-- O perfil de quem é da equipe, aberto pelo bloco de equipe do painel (2026-12-14, a pedido: "a parte de
-- visualização do perfil precisa refletir a capa da conta, info e tudo mais"). A policy de `profiles` só deixa cada
-- um ler o próprio perfil, então o dos colegas chega por esta função, com a mesma guarda de `team_members`: só quem
-- é da equipe lê, e só os campos que a pessoa preencheu na própria conta para mostrar (capa, sobre, cidade,
-- telefone, habilidades e links). `team_members` fica como está, porque o tipo de retorno dela é usado em vários
-- lugares.

create function public.team_member_profiles(p_organization_id uuid)
returns table (
  user_id uuid,
  cover_url text,
  bio text,
  location text,
  phone text,
  skills text[],
  links jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.user_id,
    p.cover_url,
    p.bio,
    p.location,
    p.phone,
    p.skills,
    p.links
  from public.organization_members m
  join public.profiles p on p.id = m.user_id
  where m.organization_id = p_organization_id
    and public.is_any_member(p_organization_id);
$$;

revoke execute on function public.team_member_profiles(uuid) from public, anon;
grant execute on function public.team_member_profiles(uuid) to authenticated;
