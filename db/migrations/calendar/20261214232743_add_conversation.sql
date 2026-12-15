-- O compromisso marcado de dentro de uma conversa (WhatsApp, Instagram) lembra de qual conversa veio: é por aqui
-- que a conversa mostra o cartão do agendamento, sem gravar nada nas mensagens dela. Apagar a conversa não apaga o
-- compromisso, só solta o vínculo.

alter table public.calendar_events
  add column conversation_id uuid references public.inbox_conversations (id) on delete set null;

create index calendar_events_conversation_idx on public.calendar_events (conversation_id) where conversation_id is not null;

create trigger calendar_events_conversation_same_organization
  before insert or update of conversation_id, organization_id on public.calendar_events
  for each row execute function public.assert_same_organization('inbox_conversations', 'conversation_id');
