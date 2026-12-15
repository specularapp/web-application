-- A comissão de cada colaborador: uma porcentagem sobre o faturamento ou sobre a venda líquida do mês, com níveis
-- opcionais (a partir de tanto, a porcentagem passa a ser outra). A regra da equipe mora em `organization_goals` e
-- vale para todos; `organization_member_goals` guarda a regra própria de quem tem uma (base nula é "segue a equipe").
-- A porcentagem é guardada em centésimos de ponto percentual: 550 é 5,50%. Cada nível é `{ "from": centavos,
-- "rate": centésimos }`, até seis por regra.

alter table public.organization_goals
  add column commission_base text not null default 'revenue' check (commission_base in ('revenue', 'net_sales')),
  add column commission_rate integer not null default 0 check (commission_rate between 0 and 10000),
  add column commission_tiers jsonb not null default '[]'::jsonb,
  add constraint organization_goals_commission_tiers_list check (jsonb_typeof(commission_tiers) = 'array'),
  add constraint organization_goals_commission_tiers_size check (jsonb_typeof(commission_tiers) <> 'array' or jsonb_array_length(commission_tiers) <= 6);

alter table public.organization_member_goals
  add column commission_base text check (commission_base is null or commission_base in ('revenue', 'net_sales')),
  add column commission_rate integer not null default 0 check (commission_rate between 0 and 10000),
  add column commission_tiers jsonb not null default '[]'::jsonb,
  add constraint organization_member_goals_commission_tiers_list check (jsonb_typeof(commission_tiers) = 'array'),
  add constraint organization_member_goals_commission_tiers_size check (jsonb_typeof(commission_tiers) <> 'array' or jsonb_array_length(commission_tiers) <= 6);

-- A venda líquida de cada pessoa da equipe no período: o total dos orçamentos que o cliente aprovou, já sem as
-- cortesias e sem o desconto, atribuído a quem responde pelo orçamento. É a mesma venda que a meta de orçamentos
-- aprovados conta, só que em dinheiro. Roda com a sessão de quem chama, então a RLS dos orçamentos segue valendo.
create or replace function public.member_sales_progress(p_organization_id uuid, p_from date, p_to date)
returns table (user_id uuid, net_sales bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with approved as (
    select
      q.id,
      q.owner_id,
      q.discount_kind::text as discount_kind,
      q.discount_value,
      coalesce(sum(case when l.courtesy = 'no' then round(l.quantity * l.unit_price) else 0 end), 0) as subtotal
    from public.quotes q
    left join public.quote_lines l on l.quote_id = q.id
    where q.organization_id = p_organization_id
      and q.status = 'approved'
      and q.responded_at is not null
      and (q.responded_at at time zone 'America/Sao_Paulo')::date >= p_from
      and (q.responded_at at time zone 'America/Sao_Paulo')::date < p_to
    group by q.id
  ),
  net as (
    select
      a.owner_id,
      a.subtotal - least(
        a.subtotal,
        case a.discount_kind
          when 'percent' then round(a.subtotal * a.discount_value / 100.0)
          when 'amount' then a.discount_value
          else 0
        end
      ) as total
    from approved a
  )
  select m.user_id, coalesce(sum(n.total), 0)::bigint
  from public.organization_members m
  left join net n on n.owner_id = m.user_id
  where m.organization_id = p_organization_id
  group by m.user_id;
$$;

revoke execute on function public.member_sales_progress(uuid, date, date) from public, anon;
grant execute on function public.member_sales_progress(uuid, date, date) to authenticated, service_role;
