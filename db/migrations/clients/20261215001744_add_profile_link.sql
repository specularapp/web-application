-- A ficha que o próprio cliente preenche: a equipe gera um link para o cadastro dele, e ele completa os dados
-- (nome, empresa, contato, documento) numa página pública. O banco guarda só o resumo do token, como nos outros
-- links públicos, e a leitura e a gravação passam por função definer concedida só a service_role: anon não tem
-- select nem update em clients.

alter table public.clients
  add column profile_token_hash text,
  add column profile_token_version integer not null default 1 check (profile_token_version > 0),
  add column profile_requested_at timestamptz,
  add column profile_submitted_at timestamptz;

create unique index clients_profile_token_idx on public.clients (profile_token_hash) where profile_token_hash is not null;

-- O que a página da ficha mostra: os dados que o cadastro já tem, para o cliente conferir e completar, e a
-- identidade da equipe que pediu. Cadastro inativo não abre.
create or replace function public.client_profile_by_token(p_token_hash text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'client', jsonb_build_object(
      'name', c.name,
      'company', c.company,
      'role', c.role,
      'email', c.email,
      'phone', c.phone,
      'website', c.website,
      'city', c.city,
      'document', c.document,
      'submittedAt', c.profile_submitted_at
    ),
    'organization', jsonb_build_object(
      'name', o.name,
      'logoUrl', o.logo_url,
      'bannerUrl', o.banner_url,
      'website', o.website
    )
  )
  from public.clients c
  join public.organizations o on o.id = c.organization_id
  where c.profile_token_hash = p_token_hash
    and c.active
  limit 1;
$$;

-- Grava o que o cliente preencheu. Campo que veio vazio não apaga o que a equipe já tinha: a ficha completa o
-- cadastro, não o esvazia. As restrições da tabela (e-mail, telefone, documento, tamanhos) valem como em qualquer
-- escrita.
create or replace function public.submit_client_profile(
  p_token_hash text,
  p_name text,
  p_company text,
  p_role text,
  p_email text,
  p_phone text,
  p_website text,
  p_city text,
  p_document text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  update public.clients c
  set name = coalesce(nullif(btrim(p_name), ''), c.name),
      company = coalesce(nullif(btrim(p_company), ''), c.company),
      role = coalesce(nullif(btrim(p_role), ''), c.role),
      email = coalesce(nullif(lower(btrim(p_email)), ''), c.email),
      phone = coalesce(nullif(p_phone, ''), c.phone),
      website = coalesce(nullif(btrim(p_website), ''), c.website),
      city = coalesce(nullif(btrim(p_city), ''), c.city),
      document = coalesce(nullif(p_document, ''), c.document),
      profile_submitted_at = now()
  where c.profile_token_hash = p_token_hash
    and c.active
  returning c.id into v_id;

  if v_id is null then
    raise exception 'Este link não vale mais. Peça um novo a quem enviou.' using errcode = 'P0001';
  end if;

  return v_id;
end;
$$;

revoke execute on function public.client_profile_by_token(text) from public, anon, authenticated;
grant execute on function public.client_profile_by_token(text) to service_role;
revoke execute on function public.submit_client_profile(text, text, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_client_profile(text, text, text, text, text, text, text, text, text) to service_role;
