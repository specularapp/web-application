-- Reagir e apagar mensagem na caixa do WhatsApp e do Instagram (2026-12-14, a pedido: "tá faltando a forma de reagir
-- a mensagem, excluir etc.", no desenho do ERP da Milena Kerbage; decidido "completo, com a Meta").
--
-- `reactions`: as reações da mensagem, uma da equipe e uma do contato, como no WhatsApp: cada item é
-- {"from": "agent" | "contact", "emoji": "👍", "by": "nome", "at": "instante"}. A da equipe sai pela Meta antes de ser
-- gravada; a do contato chega pelo webhook. Quem grava é o servidor (cliente admin), depois de conferir a equipe.
--
-- `deleted_at` e `deleted_by`: apagar a mensagem no Specular. Nem o WhatsApp nem o Instagram apagam no aparelho do
-- contato pela API, então a mensagem só sai da conversa da equipe; a linha fica, marcada, para o histórico.

alter table public.inbox_messages
  add column reactions jsonb not null default '[]'::jsonb,
  add column deleted_at timestamptz,
  add column deleted_by uuid references auth.users (id) on delete set null;

alter table public.inbox_messages
  add constraint inbox_messages_reactions_check check (jsonb_typeof(reactions) = 'array' and jsonb_array_length(reactions) <= 4);

-- A conversa lê só as que não foram apagadas.
create index inbox_messages_live_thread_idx on public.inbox_messages (conversation_id, created_at) where deleted_at is null;
