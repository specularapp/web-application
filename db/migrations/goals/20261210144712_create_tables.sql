-- As metas do mês da equipe (2026-12-10): o bloco de pontos e o desafio diário saíram do painel, a pedido, e
-- no lugar entrou a meta do negócio, que é o que motiva de verdade. Uma linha por equipe, com o alvo de cada
-- métrica; zero é métrica sem meta, que o painel não mostra. O alvo vale para todo mês até alguém mudar.
-- O que já foi feito não é gravado: sai do financeiro, dos clientes e dos orçamentos por `goals_progress`.

create table public.organization_goals (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  revenue bigint not null default 0 check (revenue between 0 and 999999999999),
  new_clients integer not null default 0 check (new_clients between 0 and 100000),
  approved_quotes integer not null default 0 check (approved_quotes between 0 and 100000),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.organization_goals enable row level security;

create policy organization_goals_select on public.organization_goals
  for select to authenticated using (public.is_member(organization_id));
create policy organization_goals_write on public.organization_goals
  for all to authenticated
  using (public.has_role(organization_id, array['owner', 'admin']::public.member_role[]))
  with check (public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));

-- O que a equipe já fez entre duas datas do fuso da casa, com a permissão de quem lê: a RLS de cada tabela
-- continua valendo. Faturamento é o que entrou de fato (confirmado, de lançamento ou de cobrança; transferência
-- entre contas e ajuste de saldo não são receita), cliente novo é quem entrou como cliente no período, e
-- orçamento aprovado conta pela data da resposta do cliente.
create or replace function public.goals_progress(p_organization_id uuid, p_from date, p_to date)
returns table (revenue bigint, new_clients integer, approved_quotes integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce((
      select sum(t.amount)
      from public.transactions t
      where t.organization_id = p_organization_id
        and t.kind = 'income'
        and t.status = 'confirmed'
        and t.origin in ('manual', 'charge')
        and t.date >= p_from
        and t.date < p_to
    ), 0)::bigint,
    (
      select count(*)
      from public.clients c
      where c.organization_id = p_organization_id
        and c.kind in ('customer', 'both')
        and (c.created_at at time zone 'America/Sao_Paulo')::date >= p_from
        and (c.created_at at time zone 'America/Sao_Paulo')::date < p_to
    )::integer,
    (
      select count(*)
      from public.quotes q
      where q.organization_id = p_organization_id
        and q.status = 'approved'
        and q.responded_at is not null
        and (q.responded_at at time zone 'America/Sao_Paulo')::date >= p_from
        and (q.responded_at at time zone 'America/Sao_Paulo')::date < p_to
    )::integer;
$$;

create trigger organization_goals_set_updated_at
  before update on public.organization_goals
  for each row execute function public.set_updated_at();

grant select, insert, update, delete on public.organization_goals to authenticated;
grant all on public.organization_goals to service_role;

revoke execute on function public.goals_progress(uuid, date, date) from public, anon;
grant execute on function public.goals_progress(uuid, date, date) to authenticated, service_role;
