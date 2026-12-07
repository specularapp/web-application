-- A página de membros em tabela (2026-12-06, a pedido) mostra a função de cada pessoa, que é o título do perfil,
-- e o último acesso. A função passa a devolver as duas colunas; o tipo de retorno muda, então ela é refeita.
-- O último acesso é o do login (`auth.users.last_sign_in_at`) e só chega a quem já é da equipe, pela mesma
-- guarda `is_any_member` de antes.

drop function if exists public.team_members(uuid);

create function public.team_members(p_organization_id uuid)
returns table (
  user_id uuid,
  name text,
  email text,
  avatar_url text,
  role public.member_role,
  created_at timestamptz,
  headline text,
  last_sign_in_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.user_id,
    p.full_name,
    p.email,
    p.avatar_url,
    m.role,
    m.created_at,
    p.headline,
    u.last_sign_in_at
  from public.organization_members m
  join public.profiles p on p.id = m.user_id
  left join auth.users u on u.id = m.user_id
  where m.organization_id = p_organization_id
    and public.is_any_member(p_organization_id)
  order by m.created_at;
$$;

revoke execute on function public.team_members(uuid) from public, anon;
grant execute on function public.team_members(uuid) to authenticated;
