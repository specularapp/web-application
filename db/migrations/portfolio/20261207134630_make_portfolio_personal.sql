-- O portfólio passa a ser da pessoa, e não da equipe (2026-12-07, a pedido: "faça o portfólio ser por conta pessoal
-- e não por equipe, só puxar os projetos das equipes"). Decidido com o usuário: cada pessoa escolhe quais projetos das
-- equipes dela entram no próprio portfólio, sem mexer no dos colegas, e o domínio próprio vai para a conta.
--
-- O que muda:
--   * o endereço é o da pessoa: a coluna `resume_slug`, sem uso desde que o currículo saiu, vira `portfolio_slug`;
--     quem é dono de equipe herda o slug dela quando está livre, para os links já espalhados seguirem chegando;
--   * `portfolio_projects` guarda a escolha de cada pessoa; o `is_public` do projeto, que valia para a equipe
--     inteira, sai, e o que estava público entra no portfólio do dono da equipe;
--   * `portfolio_domains` guarda os domínios por pessoa; os de `organization_domains` passam para o dono da equipe;
--   * `public_portfolio` acha a pessoa pelo slug dela, pelo domínio conferido ou, para link antigo, pelo slug da
--     equipe (que leva ao dono), e devolve só os projetos que ela escolheu e de equipes de que ainda faz parte.
--
-- As duas tabelas novas são da pessoa, como `profiles`: não têm `organization_id` de dono, e a policy é por
-- `user_id`. `portfolio_projects` guarda a equipe do projeto para a policy conferir que a pessoa é dela.

-- ---------- O endereço pessoal ----------

drop function if exists public.public_resume(text);

alter table public.profiles rename column resume_slug to portfolio_slug;
alter table public.profiles drop column resume_public;

do $$
declare
  team record;
begin
  for team in
    select
      o.slug,
      coalesce(
        (
          select m.user_id
          from public.organization_members m
          where m.organization_id = o.id and m.role = 'owner'
          order by m.created_at
          limit 1
        ),
        o.created_by
      ) as owner_id
    from public.organizations o
    where o.archived_at is null
    order by o.created_at
  loop
    if team.owner_id is not null then
      update public.profiles p
      set portfolio_slug = team.slug
      where p.id = team.owner_id
        and p.portfolio_slug is null
        and not exists (select 1 from public.profiles other where other.portfolio_slug = team.slug);
    end if;
  end loop;
end;
$$;

-- ---------- Os projetos de cada portfólio ----------

create table public.portfolio_projects (
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);

create index portfolio_projects_project_idx on public.portfolio_projects (project_id);
create index portfolio_projects_organization_idx on public.portfolio_projects (organization_id);

alter table public.portfolio_projects enable row level security;

-- Ver e tirar é só da própria pessoa. Pôr exige que ela escreva na equipe (o que já confere o segundo fator) e que o
-- projeto seja daquela equipe e visível para ela: a subconsulta passa pela RLS de `projects`.
create policy portfolio_projects_select on public.portfolio_projects
  for select to authenticated using (user_id = (select auth.uid()));
create policy portfolio_projects_insert on public.portfolio_projects
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.can_write(portfolio_projects.organization_id)
    and exists (
      select 1
      from public.projects p
      where p.id = portfolio_projects.project_id
        and p.organization_id = portfolio_projects.organization_id
        and not p.board_only
    )
  );
create policy portfolio_projects_delete on public.portfolio_projects
  for delete to authenticated using (user_id = (select auth.uid()));

insert into public.portfolio_projects (user_id, project_id, organization_id)
select owner.user_id, p.id, p.organization_id
from public.projects p
join public.organizations o on o.id = p.organization_id
cross join lateral (
  select coalesce(
    (
      select m.user_id
      from public.organization_members m
      where m.organization_id = o.id and m.role = 'owner'
      order by m.created_at
      limit 1
    ),
    o.created_by
  ) as user_id
) owner
where p.is_public = true and owner.user_id is not null
on conflict do nothing;

-- O gatilho do "Atualizado em" listava `is_public`; sem recriar, a coluna não sai.
drop trigger if exists projects_set_updated_at on public.projects;

create trigger projects_set_updated_at
  before update of
    slug, name, url, description, client_id, owner_id, folder_id, status, tags, tools,
    budget_min, budget_max, started_at, due_at, progress, cover_url, hue, glyph, logo_url
  on public.projects
  for each row execute function public.set_updated_at();

alter table public.projects drop column is_public;

-- ---------- Os domínios de cada portfólio ----------

create table public.portfolio_domains (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Único na casa inteira: duas pessoas no mesmo endereço não teriam como dizer qual portfólio servir.
  domain text not null unique
    check (
      domain = lower(domain)
      and char_length(domain) <= 253
      and domain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$'
    ),
  -- Só serve o portfólio depois de conferido, senão qualquer um apontaria um domínio e a casa serviria sem perguntar.
  verified_at timestamptz,
  checked_at timestamptz,
  check_error text check (check_error is null or char_length(check_error) <= 300),
  created_at timestamptz not null default now()
);

create index portfolio_domains_user_idx on public.portfolio_domains (user_id, created_at);

alter table public.portfolio_domains enable row level security;

-- O segundo fator na escrita, rodando como dono da função: `mfa_satisfied()` direto na policy lê `auth.mfa_factors`
-- com a permissão de quem consulta e responde "permission denied" (o engano corrigido em
-- `security/20261206160000_fix_direct_mfa_policies.sql`).
create or replace function public.can_write_own()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and public.mfa_satisfied();
$$;

create policy portfolio_domains_select on public.portfolio_domains
  for select to authenticated using (user_id = (select auth.uid()));
create policy portfolio_domains_insert on public.portfolio_domains
  for insert to authenticated with check (user_id = (select auth.uid()) and public.can_write_own());
create policy portfolio_domains_update on public.portfolio_domains
  for update to authenticated
  using (user_id = (select auth.uid()) and public.can_write_own())
  with check (user_id = (select auth.uid()) and public.can_write_own());
create policy portfolio_domains_delete on public.portfolio_domains
  for delete to authenticated using (user_id = (select auth.uid()) and public.can_write_own());

insert into public.portfolio_domains (user_id, domain, verified_at, checked_at, check_error, created_at)
select owner.user_id, d.domain, d.verified_at, d.checked_at, d.check_error, d.created_at
from public.organization_domains d
join public.organizations o on o.id = d.organization_id
cross join lateral (
  select coalesce(
    (
      select m.user_id
      from public.organization_members m
      where m.organization_id = o.id and m.role = 'owner'
      order by m.created_at
      limit 1
    ),
    o.created_by
  ) as user_id
) owner
where owner.user_id is not null
on conflict (domain) do nothing;

drop table public.organization_domains;

-- ---------- A leitura pública ----------

drop function if exists public.public_portfolio(text);

create function public.public_portfolio(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with candidates as (
    select p.id, 1 as rank
    from public.profiles p
    where p.portfolio_slug = p_slug
    union all
    select d.user_id, 2
    from public.portfolio_domains d
    where d.domain = p_slug and d.verified_at is not null
    union all
    select
      coalesce(
        (
          select m.user_id
          from public.organization_members m
          where m.organization_id = o.id and m.role = 'owner'
          order by m.created_at
          limit 1
        ),
        o.created_by
      ),
      3
    from public.organizations o
    where o.slug = p_slug and o.archived_at is null
  ),
  person as (
    select p.*
    from candidates c
    join public.profiles p on p.id = c.id
    order by c.rank
    limit 1
  )
  select jsonb_build_object(
    'owner', jsonb_build_object(
      'name', coalesce(w.full_name, ''),
      'slug', w.portfolio_slug,
      'avatarUrl', w.avatar_url,
      'coverUrl', w.cover_url,
      'headline', w.headline,
      'bio', w.bio,
      'location', w.location,
      'links', w.links,
      'industry', (select o.industry from public.organizations o where o.id = w.current_organization_id)
    ),
    'projects', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', p.id,
            'name', p.name,
            'description', p.description,
            'url', p.url,
            'coverUrl', p.cover_url,
            'logoUrl', p.logo_url,
            'tags', p.tags,
            'tools', p.tools,
            'hue', p.hue,
            'startedAt', p.started_at,
            'status', p.status,
            'budgetMin', p.budget_min,
            'budgetMax', p.budget_max,
            'dueAt', p.due_at,
            'team', jsonb_build_object('name', o.name, 'logoUrl', o.logo_url),
            'client',
              case
                when c.id is null then null
                else jsonb_build_object('name', c.name, 'company', c.company, 'logoUrl', coalesce(c.company_logo_url, c.avatar_url))
              end
          )
          order by p.started_at desc
        )
        from public.portfolio_projects pp
        join public.projects p on p.id = pp.project_id and not p.board_only
        join public.organizations o on o.id = p.organization_id and o.archived_at is null
        join public.organization_members m on m.organization_id = p.organization_id and m.user_id = pp.user_id
        left join public.clients c on c.id = p.client_id
        where pp.user_id = w.id
      ),
      '[]'::jsonb
    )
  )
  from person w;
$$;

-- ---------- Permissões ----------

revoke execute on function public.can_write_own() from public, anon;
grant execute on function public.can_write_own() to authenticated;

revoke execute on function public.public_portfolio(text) from public, anon, authenticated;
grant execute on function public.public_portfolio(text) to service_role;

grant select, insert, delete on public.portfolio_projects to authenticated;
grant all on public.portfolio_projects to service_role;

grant select, insert, update, delete on public.portfolio_domains to authenticated;
grant all on public.portfolio_domains to service_role;
