-- A caixa de entrada dos canais da Meta no banco (2026-12-07, a pedido: "envio e recebimento de mensagens do
-- WhatsApp, do Instagram e do Messenger ligados ao inbox existente"). Até aqui a tela de cada canal lia dados de
-- exemplo; agora as conversas e as mensagens moram aqui, uma conversa por contato e canal na equipe.
--
-- Quem escreve:
--   * o webhook da Meta, com a chave secreta: conversa nova, mensagem que chegou e a situação de entrega das que
--     saíram (enviada, entregue, lida, não entregue);
--   * a pessoa da equipe, pela RLS: a mensagem que ela manda (sempre em nome dela, nascendo "enviando") e a nota
--     interna, a conversa nova do WhatsApp (que só abre por modelo aprovado) e o que é dela na conversa (situação,
--     responsável, fixar, favoritar, lida). A ida até a Meta e a volta da situação são do servidor.
--
-- O que a conversa mostra na lista (última mensagem, não lidas, janela de 24 horas, desde quando o contato espera)
-- é mantido por gatilho a cada mensagem, para a web e o aplicativo verem o mesmo sem repetir a regra.

create table public.inbox_conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  channel public.channel_kind not null,
  -- Quem é o contato no canal: o wa_id (ou o id de usuário da Meta, quando o WhatsApp não manda telefone), o id do
  -- Instagram com escopo da conta, ou o id do Messenger com escopo da página.
  contact_external_id text not null check (char_length(contact_external_id) between 1 and 128),
  contact_name text not null default '' check (char_length(contact_name) <= 120),
  contact_phone text check (contact_phone is null or contact_phone ~ '^[0-9]{8,15}$'),
  contact_username text check (contact_username is null or char_length(contact_username) <= 60),
  status text not null default 'aberta' check (status in ('aberta', 'aguardando', 'resolvida')),
  assignee_id uuid references auth.users (id) on delete set null,
  unread integer not null default 0 check (unread between 0 and 100000),
  pinned boolean not null default false,
  starred boolean not null default false,
  waiting_since timestamptz,
  window_expires_at timestamptz,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint inbox_conversations_contact_per_channel unique (organization_id, channel, contact_external_id)
);

create table public.inbox_messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  conversation_id uuid not null references public.inbox_conversations (id) on delete cascade,
  -- O id da mensagem na Meta (wamid no WhatsApp, mid no Instagram e no Messenger): é por ele que a reentrega do
  -- webhook não duplica e que a situação de entrega acha a mensagem.
  external_id text check (external_id is null or char_length(external_id) between 1 and 256),
  author text not null check (author in ('contact', 'agent', 'system')),
  author_id uuid references auth.users (id) on delete set null,
  author_name text not null default '' check (char_length(author_name) <= 120),
  kind text not null default 'text' check (kind in ('text', 'image', 'audio', 'document', 'template', 'note')),
  body text not null default '' check (char_length(body) <= 4096),
  status text check (status is null or status in ('sending', 'sent', 'delivered', 'read', 'failed')),
  error text check (error is null or char_length(error) <= 300),
  attachment jsonb check (attachment is null or jsonb_typeof(attachment) = 'object'),
  template jsonb check (template is null or jsonb_typeof(template) = 'object'),
  reply_to_id uuid references public.inbox_messages (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint inbox_messages_external_once unique (conversation_id, external_id)
);

create index inbox_conversations_list_idx on public.inbox_conversations (organization_id, channel, last_message_at desc);
create index inbox_messages_thread_idx on public.inbox_messages (conversation_id, created_at);
create index inbox_messages_external_idx on public.inbox_messages (organization_id, external_id) where external_id is not null;

alter table public.inbox_conversations enable row level security;
alter table public.inbox_messages enable row level security;

create policy inbox_conversations_select on public.inbox_conversations
  for select to authenticated using (public.is_member(organization_id));
create policy inbox_conversations_insert on public.inbox_conversations
  for insert to authenticated with check (public.can_write(organization_id));
create policy inbox_conversations_update on public.inbox_conversations
  for update to authenticated using (public.can_write(organization_id)) with check (public.can_write(organization_id));

create policy inbox_messages_select on public.inbox_messages
  for select to authenticated using (public.is_member(organization_id));
-- A pessoa só escreve em nome dela, e a mensagem para fora nasce "enviando": quem diz que saiu é o servidor.
create policy inbox_messages_insert on public.inbox_messages
  for insert to authenticated
  with check (
    public.can_write(organization_id)
    and author = 'agent'
    and author_id = (select auth.uid())
    and external_id is null
    and error is null
    and ((kind = 'note' and status is null) or (kind <> 'note' and status = 'sending'))
  );

-- O responsável precisa ser da equipe da conversa.
create or replace function public.assert_inbox_assignee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assignee_id is not null and not exists (
    select 1 from public.organization_members m
    where m.organization_id = new.organization_id and m.user_id = new.assignee_id
  ) then
    raise exception 'O responsável precisa ser da equipe';
  end if;
  return new;
end;
$$;

-- A conversa acompanha cada mensagem: a do contato abre a janela de 24 horas, soma uma não lida e marca desde quando
-- ele espera; a da equipe (que não seja nota) zera a espera e as não lidas e deixa a conversa com quem respondeu.
create or replace function public.touch_inbox_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.author = 'contact' then
    update public.inbox_conversations c
    set last_message_at = greatest(coalesce(c.last_message_at, new.created_at), new.created_at),
        window_expires_at = greatest(coalesce(c.window_expires_at, new.created_at), new.created_at + interval '24 hours'),
        unread = least(c.unread + 1, 100000),
        waiting_since = coalesce(c.waiting_since, new.created_at),
        status = case when c.status = 'resolvida' then 'aberta' else c.status end
    where c.id = new.conversation_id;
  elsif new.author = 'agent' and new.kind <> 'note' then
    update public.inbox_conversations c
    set last_message_at = greatest(coalesce(c.last_message_at, new.created_at), new.created_at),
        unread = 0,
        waiting_since = null,
        status = 'aberta',
        assignee_id = coalesce(c.assignee_id, new.author_id)
    where c.id = new.conversation_id;
  else
    update public.inbox_conversations c
    set last_message_at = greatest(coalesce(c.last_message_at, new.created_at), new.created_at)
    where c.id = new.conversation_id;
  end if;
  return new;
end;
$$;

create trigger inbox_conversations_set_updated_at
  before update on public.inbox_conversations
  for each row execute function public.set_updated_at();

create trigger inbox_conversations_assignee_in_team
  before insert or update of assignee_id, organization_id on public.inbox_conversations
  for each row execute function public.assert_inbox_assignee();

create trigger inbox_messages_conversation_same_organization
  before insert or update of conversation_id, organization_id on public.inbox_messages
  for each row execute function public.assert_same_organization('inbox_conversations', 'conversation_id');

create trigger inbox_messages_reply_same_organization
  before insert or update of reply_to_id, organization_id on public.inbox_messages
  for each row execute function public.assert_same_organization('inbox_messages', 'reply_to_id');

create trigger inbox_messages_touch_conversation
  after insert on public.inbox_messages
  for each row execute function public.touch_inbox_conversation();

revoke execute on function public.assert_inbox_assignee() from public, anon;
revoke execute on function public.touch_inbox_conversation() from public, anon;

-- A tela muda só o que é da equipe na conversa; quem o contato é vem da Meta, pelo servidor.
grant select, insert on public.inbox_conversations to authenticated;
grant update (status, assignee_id, unread, pinned, starred, waiting_since) on public.inbox_conversations to authenticated;
grant select, insert on public.inbox_messages to authenticated;
grant all on public.inbox_conversations, public.inbox_messages to service_role;
