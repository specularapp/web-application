-- O módulo do WhatsApp além da caixa de entrada (2026-12-09, a pedido: "no whatsapp, coloque um botão de transmissão
-- [...] precisa criar uma parte de segmento também" e "precisa ter um módulo para criar modelo para o whatsapp
-- também, deixe tudo ligado a um módulo de forma organizada"). Três peças que se encaixam:
--
--   * modelos: a mensagem que a Meta aprova antes de poder abrir conversa ou disparar em massa. Nasce aqui como
--     rascunho, vai para a Meta (pendente), e a sincronização traz a decisão (aprovado, rejeitado com o motivo);
--     os modelos feitos direto na Meta entram pela mesma sincronização;
--   * segmentos: quem recebe, guardado como regra (clientes por tipo, etiqueta, cidade, favoritos; conversas do
--     WhatsApp por situação e pelo último contato), e não como lista fixa: a base muda e o segmento acompanha;
--   * transmissões: um modelo aprovado para um segmento, com as variáveis preenchidas por contato. Os destinatários
--     são congelados no disparo, e cada envio vira a mensagem da conversa do contato na caixa de entrada, que é de
--     onde vem a situação de entrega (enviada, entregue, lida, não entregue).
--
-- Quem escreve modelos e segmentos é a equipe, pela RLS. A transmissão é criada pela equipe, e os envios (a situação
-- de cada destinatário e os números da transmissão) são do servidor, com a chave secreta.

create table public.whatsapp_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  -- O nome que a Meta exige: minúsculas, números e sublinhado.
  name text not null check (name ~ '^[a-z0-9_]{1,512}$'),
  language text not null default 'pt_BR' check (language ~ '^[a-z]{2}(_[A-Z]{2})?$'),
  category text not null check (category in ('MARKETING', 'UTILITY', 'AUTHENTICATION')),
  header_text text check (public.text_len_ok(header_text, 1, 60)),
  body text not null check (char_length(body) between 1 and 1024),
  footer text check (public.text_len_ok(footer, 1, 60)),
  -- Os botões, na ordem: [{ "type": "QUICK_REPLY" | "URL", "text": "...", "url": "..." }].
  buttons jsonb not null default '[]'::jsonb check (jsonb_typeof(buttons) = 'array' and jsonb_array_length(buttons) <= 10),
  -- Um exemplo para cada variável do corpo, que a Meta pede para revisar o modelo.
  examples text[] not null default '{}' check (public.text_array_ok(examples, 20, 200)),
  status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected', 'paused', 'disabled')),
  meta_id text check (public.text_len_ok(meta_id, 1, 64)),
  rejection_reason text check (public.text_len_ok(rejection_reason, 1, 300)),
  synced_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name, language)
);

create table public.whatsapp_segments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 300),
  -- A regra, lida por `features/whatsapp/segments.ts`: de onde vêm os contatos e os filtros de cada fonte.
  rules jsonb not null default '{}'::jsonb check (jsonb_typeof(rules) = 'object'),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table public.whatsapp_broadcasts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  reference text not null default '',
  name text not null check (char_length(name) between 2 and 120),
  template_id uuid references public.whatsapp_templates (id) on delete set null,
  -- O modelo como foi no disparo: apagar ou mudar o modelo depois não muda o que a transmissão mandou.
  template_name text not null check (char_length(template_name) between 1 and 512),
  template_language text not null,
  template_body text not null check (char_length(template_body) <= 1024),
  segment_id uuid references public.whatsapp_segments (id) on delete set null,
  segment_name text not null default '' check (char_length(segment_name) <= 80),
  -- O que entra em cada variável: [{ "source": "name" | "firstName" | "company" | "fixed", "value": "..." }].
  variables jsonb not null default '[]'::jsonb check (jsonb_typeof(variables) = 'array'),
  status text not null default 'sending' check (status in ('sending', 'done', 'cancelled', 'failed')),
  total integer not null default 0 check (total >= 0),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, reference)
);

create table public.whatsapp_broadcast_recipients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  broadcast_id uuid not null references public.whatsapp_broadcasts (id) on delete cascade,
  phone text not null check (phone ~ '^[0-9]{10,15}$'),
  name text not null default '' check (char_length(name) <= 120),
  client_id uuid references public.clients (id) on delete set null,
  -- A mensagem na caixa de entrada: é dela que vem a situação de entrega, atualizada pelo webhook da Meta.
  message_id uuid references public.inbox_messages (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  error text check (public.text_len_ok(error, 1, 300)),
  sent_at timestamptz,
  unique (broadcast_id, phone)
);

create index whatsapp_templates_organization_idx on public.whatsapp_templates (organization_id, status, name);
create index whatsapp_segments_organization_idx on public.whatsapp_segments (organization_id, name);
create index whatsapp_broadcasts_organization_idx on public.whatsapp_broadcasts (organization_id, created_at desc);
create index whatsapp_broadcast_recipients_broadcast_idx on public.whatsapp_broadcast_recipients (broadcast_id, status);
create index whatsapp_broadcast_recipients_message_idx on public.whatsapp_broadcast_recipients (message_id);

alter table public.whatsapp_templates enable row level security;
alter table public.whatsapp_segments enable row level security;
alter table public.whatsapp_broadcasts enable row level security;
alter table public.whatsapp_broadcast_recipients enable row level security;

create policy whatsapp_templates_select on public.whatsapp_templates for select to authenticated using (public.is_member(organization_id));
create policy whatsapp_templates_write on public.whatsapp_templates for all to authenticated
  using (public.can_write(organization_id)) with check (public.can_write(organization_id));

create policy whatsapp_segments_select on public.whatsapp_segments for select to authenticated using (public.is_member(organization_id));
create policy whatsapp_segments_write on public.whatsapp_segments for all to authenticated
  using (public.can_write(organization_id)) with check (public.can_write(organization_id));

-- A transmissão nasce pela equipe; o andamento (destinatários, situação, fim) é do servidor.
create policy whatsapp_broadcasts_select on public.whatsapp_broadcasts for select to authenticated using (public.is_member(organization_id));
create policy whatsapp_broadcasts_insert on public.whatsapp_broadcasts for insert to authenticated
  with check (public.can_write(organization_id) and created_by = (select auth.uid()));

create policy whatsapp_broadcast_recipients_select on public.whatsapp_broadcast_recipients for select to authenticated using (public.is_member(organization_id));

create trigger whatsapp_templates_set_updated_at before update on public.whatsapp_templates
  for each row execute function public.set_updated_at();
create trigger whatsapp_segments_set_updated_at before update on public.whatsapp_segments
  for each row execute function public.set_updated_at();
create trigger whatsapp_broadcasts_set_reference before insert on public.whatsapp_broadcasts
  for each row execute function public.set_reference('whatsapp_broadcast', 'TRM');

create trigger whatsapp_broadcasts_template_same_organization before insert or update of template_id, organization_id on public.whatsapp_broadcasts
  for each row execute function public.assert_same_organization('whatsapp_templates', 'template_id');
create trigger whatsapp_broadcasts_segment_same_organization before insert or update of segment_id, organization_id on public.whatsapp_broadcasts
  for each row execute function public.assert_same_organization('whatsapp_segments', 'segment_id');
create trigger whatsapp_broadcast_recipients_broadcast_same_organization before insert or update of broadcast_id, organization_id on public.whatsapp_broadcast_recipients
  for each row execute function public.assert_same_organization('whatsapp_broadcasts', 'broadcast_id');
create trigger whatsapp_broadcast_recipients_client_same_organization before insert or update of client_id, organization_id on public.whatsapp_broadcast_recipients
  for each row execute function public.assert_same_organization('clients', 'client_id');

-- Os números de cada transmissão, lidos das mensagens da caixa de entrada: nada disso é gravado, para nunca divergir
-- da situação que o webhook atualiza.
create view public.whatsapp_broadcast_stats
with (security_invoker = true) as
  select
    r.broadcast_id,
    r.organization_id,
    count(*)::integer as total,
    count(*) filter (where r.status = 'pending')::integer as pending,
    count(*) filter (where r.status = 'failed' or m.status = 'failed')::integer as failed,
    count(*) filter (where m.status in ('sent', 'delivered', 'read'))::integer as sent,
    count(*) filter (where m.status in ('delivered', 'read'))::integer as delivered,
    count(*) filter (where m.status = 'read')::integer as read
  from public.whatsapp_broadcast_recipients r
  left join public.inbox_messages m on m.id = r.message_id
  group by r.broadcast_id, r.organization_id;

grant select on public.whatsapp_broadcast_stats to authenticated;
