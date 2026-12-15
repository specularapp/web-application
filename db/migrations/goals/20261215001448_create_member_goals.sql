-- A meta de cada colaborador: os mesmos três alvos da meta da equipe (faturamento, clientes novos e orçamentos
-- aprovados), uma linha por pessoa. Como a da equipe, vale para todo mês até alguém mudar. O que cada um já fez
-- não é gravado: sai do financeiro, dos clientes e dos orçamentos por `member_goals_progress`.

create table public.organization_member_goals (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  revenue bigint not null default 0 check (revenue between 0 and 999999999999),
  new_clients integer not null default 0 check (new_clients between 0 and 100000),
  approved_quotes integer not null default 0 check (approved_quotes between 0 and 100000),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create index organization_member_goals_user_idx on public.organization_member_goals (user_id);

alter table public.organization_member_goals enable row level security;

-- A equipe lê a meta de todos, que é o que deixa cada um ver a própria e o time se enxergar; só dono e
-- administrador escrevem, como na meta da equipe.
create policy organization_member_goals_select on public.organization_member_goals
  for select to authenticated using (public.is_member(organization_id));
create policy organization_member_goals_write on public.organization_member_goals
  for all to authenticated
  using (public.has_role(organization_id, array['owner', 'admin']::public.member_role[]))
  with check (public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));

-- A meta só existe para quem é da equipe: a RLS olha a linha, e a linha sozinha não diz se a pessoa pertence a ela.
create or replace function public.assert_goal_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.organization_members m
    where m.organization_id = new.organization_id and m.user_id = new.user_id
  ) then
    raise exception 'Só quem é da equipe pode ter meta.' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- O que cada pessoa da equipe já fez no período, pelas mesmas contas de `goals_progress`, atribuídas a alguém:
-- o dinheiro que entrou vai para quem responde pela cobrança (ou para quem lançou, quando não veio de cobrança); o
-- cliente novo, para quem cadastrou; o orçamento aprovado, para quem responde por ele. Roda com a sessão de quem
-- chama, então cada tabela segue com a própria RLS.
create or replace function public.member_goals_progress(p_organization_id uuid, p_from date, p_to date)
returns table (user_id uuid, revenue bigint, new_clients integer, approved_quotes integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with income as (
    select coalesce(ch.owner_id, t.created_by) as person, sum(t.amount) as total
    from public.transactions t
    left join public.charges ch on ch.id = t.charge_id
    where t.organization_id = p_organization_id
      and t.kind = 'income'
      and t.status = 'confirmed'
      and t.origin in ('manual', 'charge')
      and t.date >= p_from
      and t.date < p_to
    group by 1
  ),
  newcomers as (
    select c.created_by as person, count(*) as total
    from public.clients c
    where c.organization_id = p_organization_id
      and c.kind in ('customer', 'both')
      and (c.created_at at time zone 'America/Sao_Paulo')::date >= p_from
      and (c.created_at at time zone 'America/Sao_Paulo')::date < p_to
    group by 1
  ),
  approvals as (
    select q.owner_id as person, count(*) as total
    from public.quotes q
    where q.organization_id = p_organization_id
      and q.status = 'approved'
      and q.responded_at is not null
      and (q.responded_at at time zone 'America/Sao_Paulo')::date >= p_from
      and (q.responded_at at time zone 'America/Sao_Paulo')::date < p_to
    group by 1
  )
  select
    m.user_id,
    coalesce(i.total, 0)::bigint,
    coalesce(n.total, 0)::integer,
    coalesce(a.total, 0)::integer
  from public.organization_members m
  left join income i on i.person = m.user_id
  left join newcomers n on n.person = m.user_id
  left join approvals a on a.person = m.user_id
  where m.organization_id = p_organization_id;
$$;

create trigger organization_member_goals_member
  before insert or update of user_id, organization_id on public.organization_member_goals
  for each row execute function public.assert_goal_member();

create trigger organization_member_goals_set_updated_at
  before update on public.organization_member_goals
  for each row execute function public.set_updated_at();

grant select, insert, update, delete on public.organization_member_goals to authenticated, service_role;

revoke execute on function public.assert_goal_member() from public, anon;
revoke execute on function public.member_goals_progress(uuid, date, date) from public, anon;
grant execute on function public.member_goals_progress(uuid, date, date) to authenticated, service_role;

comment on table public.organization_member_goals is 'A meta de cada colaborador da equipe: faturamento, clientes novos e orçamentos aprovados, valendo para todo mês até mudar.';
