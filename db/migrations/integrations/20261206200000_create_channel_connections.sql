-- As conexões de canal da equipe com a Meta (2026-12-06, a pedido: "conectar WhatsApp e Instagram de verdade às
-- automações"). Uma linha por canal e por equipe: o WhatsApp pelo número da WhatsApp Cloud API, o Instagram pela
-- conta profissional na API do Instagram. A chegada de uma mensagem acha a equipe pelo id externo (o número no
-- WhatsApp, a conta no Instagram), por isso ele é único na casa inteira.
--
-- O token de acesso é guardado cifrado (AES-256-GCM, chave derivada do segredo da casa no servidor) e nunca sai
-- para a tela: o `authenticated` não tem `select` na coluna `token_cipher`, só nas outras. Quem lê o token é o
-- servidor, com a chave secreta, na hora de mandar a mensagem.
--
-- Escrita como as outras desde a correção de 2026-12-06: o fator duplo entra por `can_write` (que roda como dono
-- da função) e a escrita é separada em insert, update e delete, nunca `for all`.

create type public.channel_kind as enum ('whatsapp', 'instagram');

create table public.channel_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  channel public.channel_kind not null,
  -- O id do número de telefone (WhatsApp) ou o id da conta profissional (Instagram), só dígitos.
  external_id text not null check (external_id ~ '^[0-9]{5,30}$'),
  -- O que a Meta respondeu na conferência: o número com o nome verificado, ou o @ da conta.
  display_name text not null default '' check (char_length(display_name) <= 120),
  token_cipher text not null check (char_length(token_cipher) between 20 and 4000),
  connected_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint channel_connections_one_per_team unique (organization_id, channel),
  constraint channel_connections_external_unique unique (channel, external_id)
);

create trigger channel_connections_set_updated_at
  before update on public.channel_connections
  for each row execute function public.set_updated_at();

alter table public.channel_connections enable row level security;

create policy channel_connections_select on public.channel_connections
  for select to authenticated using (public.is_member(organization_id));
create policy channel_connections_insert on public.channel_connections
  for insert to authenticated
  with check (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));
create policy channel_connections_update on public.channel_connections
  for update to authenticated
  using (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]))
  with check (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));
create policy channel_connections_delete on public.channel_connections
  for delete to authenticated
  using (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));

-- A tela lê tudo menos o token; escreve tudo (o token chega cifrado pelo servidor).
grant select (id, organization_id, channel, external_id, display_name, connected_by, created_at, updated_at) on public.channel_connections to authenticated;
grant insert, update, delete on public.channel_connections to authenticated;
grant all on public.channel_connections to service_role;
