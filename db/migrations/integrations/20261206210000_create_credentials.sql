-- As credenciais da equipe para as automações (2026-12-06, a pedido: "faça nos https e o que precisar autenticação
-- com credencial, para o sistema pedir para vincular credencial, igual temos no n8n"). Uma linha por credencial,
-- com nome e tipo (Bearer, Basic, cabeçalho ou parâmetro na URL); o passo de Requisição HTTP e o de Chamar webhook
-- apontam para ela pelo id, e o motor monta a autenticação na hora de chamar.
--
-- O segredo é guardado cifrado (AES-256-GCM, chave derivada do segredo da casa no servidor) e nunca volta para a
-- tela: o `authenticated` não tem `select` na coluna `secret_cipher`. A tela vê o nome, o tipo e uma dica do segredo
-- (os últimos caracteres), como o n8n mostra o valor mascarado. Quem abre o segredo é o servidor, com a chave secreta.
--
-- Escrita pelo `can_write` e separada em insert, update e delete, nunca `for all`.

create type public.credential_kind as enum ('bearer', 'basic', 'header', 'query');

create table public.credentials (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  kind public.credential_kind not null,
  -- O que dá para mostrar sem expor o segredo: "Bearer ••••a1b2", "usuario ••••".
  hint text not null default '' check (char_length(hint) <= 120),
  secret_cipher text not null check (char_length(secret_cipher) between 20 and 8000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint credentials_name_per_team unique (organization_id, name)
);

create index credentials_organization_idx on public.credentials (organization_id);

create trigger credentials_set_updated_at
  before update on public.credentials
  for each row execute function public.set_updated_at();

alter table public.credentials enable row level security;

create policy credentials_select on public.credentials
  for select to authenticated using (public.is_member(organization_id));
create policy credentials_insert on public.credentials
  for insert to authenticated with check (public.can_write(organization_id));
create policy credentials_update on public.credentials
  for update to authenticated using (public.can_write(organization_id)) with check (public.can_write(organization_id));
create policy credentials_delete on public.credentials
  for delete to authenticated using (public.can_write(organization_id));

-- A tela lê tudo menos o segredo; escreve tudo (o segredo chega cifrado pelo servidor).
grant select (id, organization_id, name, kind, hint, created_by, created_at, updated_at) on public.credentials to authenticated;
grant insert, update, delete on public.credentials to authenticated;
grant all on public.credentials to service_role;
