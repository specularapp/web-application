-- O que a análise dos apps da Meta pede (2026-12-09, a pedido: "monte tudo organizado ... para usar em produção e
-- mandar para a Meta"): a coexistência do WhatsApp com o app WhatsApp Business, a desautorização e a exclusão de
-- dados pedidas pela Meta, e a passagem da conversa da automação para uma pessoa.

-- Conexão: quem autorizou do lado da Meta (o id que chega nos avisos de desautorização e exclusão), a empresa no
-- Business Manager, e o estado da coexistência. `coexistence` é o número que continua no app WhatsApp Business; os
-- dois instantes marcam os pedidos de sincronização de contatos e de histórico, que a Meta só aceita uma vez.
alter table public.channel_connections
  add column meta_user_id text check (meta_user_id is null or meta_user_id ~ '^[0-9]{5,30}$'),
  add column business_id text check (business_id is null or business_id ~ '^[0-9]{5,30}$'),
  add column platform_type text check (platform_type is null or char_length(platform_type) <= 40),
  add column coexistence boolean not null default false,
  add column contacts_synced_at timestamptz,
  add column history_synced_at timestamptz;

create index channel_connections_meta_user_idx on public.channel_connections (meta_user_id) where meta_user_id is not null;

grant select (meta_user_id, business_id, platform_type, coexistence, contacts_synced_at, history_synced_at) on public.channel_connections to authenticated;

-- Pedidos de exclusão de dados que chegam pela Meta. Ninguém do lado de fora lê a tabela: a página pública de status
-- lê pelo código, no servidor, e só a situação e as datas.
create table public.meta_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  confirmation_code text not null unique check (confirmation_code ~ '^[A-Z0-9]{12}$'),
  app text not null check (app in ('facebook', 'instagram')),
  meta_user_id text not null check (meta_user_id ~ '^[0-9]{1,40}$'),
  status text not null default 'received' check (status in ('received', 'completed')),
  connections_removed integer not null default 0 check (connections_removed >= 0),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

alter table public.meta_deletion_requests enable row level security;
revoke all on public.meta_deletion_requests from anon, authenticated;
grant all on public.meta_deletion_requests to service_role;

-- Atendimento humano: com `handoff_at` preenchido a conversa está com uma pessoa e as automações não respondem até
-- a equipe devolver (limpar o campo). O motivo diz por que passou, para quem pega a conversa entender o contexto.
alter table public.inbox_conversations
  add column handoff_at timestamptz,
  add column handoff_reason text check (handoff_reason is null or char_length(handoff_reason) <= 200);

grant update (handoff_at, handoff_reason) on public.inbox_conversations to authenticated;
