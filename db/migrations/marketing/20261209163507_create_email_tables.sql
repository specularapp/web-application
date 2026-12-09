-- O e-mail marketing no banco (2026-12-09, a pedido: "ligar NPS e e-mail marketing ao banco"). O editor, a galeria e o
-- relatório já existiam sobre dados de exemplo; aqui nasce o que eles leem:
--
--   * campanhas: o documento do editor, o assunto, o remetente, o público e quando sai (agora ou agendado);
--   * modelos da equipe: os salvos a partir de um e-mail (os prontos seguem no código, `email-models.ts`);
--   * destinatários: congelados no disparo, com o id da entrega no Resend, que o webhook usa para marcar entrega,
--     abertura, clique, devolução e denúncia de spam. Os números do relatório saem daqui, sem contador à parte;
--   * cliques: um por clique, com o endereço, para a lista de links do relatório;
--   * descadastros: quem pediu para não receber mais, por e-mail, valendo para as próximas campanhas da equipe.
--
-- O público não é uma lista nova: são os segmentos que o WhatsApp já usa (`whatsapp_segments`), lidos do lado dos
-- clientes com e-mail, mais "todos os clientes com e-mail". Assim a casa tem um lugar só para dizer quem recebe.

create table public.marketing_email_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 200),
  category text not null default 'simples' check (category in ('boas-vindas', 'newsletter', 'oferta', 'relacionamento', 'evento', 'simples')),
  accent text not null default '#0a84ff' check (accent ~ '^#[0-9a-fA-F]{6}$'),
  subject text not null default '' check (char_length(subject) <= 200),
  preheader text not null default '' check (char_length(preheader) <= 200),
  doc jsonb not null check (jsonb_typeof(doc) = 'object' and pg_column_size(doc) <= 1048576),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.marketing_campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  subject text not null default '' check (char_length(subject) <= 200),
  preheader text not null default '' check (char_length(preheader) <= 200),
  from_name text not null default '' check (char_length(from_name) <= 80),
  -- Para onde vai a resposta do cliente. O endereço de saída é o domínio verificado no Resend.
  reply_to text check (public.text_len_ok(reply_to, 3, 254)),
  -- Os públicos: 'todos' (clientes com e-mail) ou o id de um segmento.
  audience text[] not null default '{}' check (public.text_array_ok(audience, 20, 40)),
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'sending', 'sent', 'failed')),
  scheduled_at timestamptz,
  sent_at timestamptz,
  -- O modelo de origem: o id de um modelo pronto do código ou de `marketing_email_templates`.
  template_id text check (public.text_len_ok(template_id, 1, 60)),
  doc jsonb not null check (jsonb_typeof(doc) = 'object' and pg_column_size(doc) <= 1048576),
  error text not null default '' check (char_length(error) <= 300),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'scheduled' or scheduled_at is not null)
);

create table public.marketing_campaign_recipients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  campaign_id uuid not null references public.marketing_campaigns (id) on delete cascade,
  client_id uuid references public.clients (id) on delete set null,
  email text not null check (char_length(email) between 3 and 254),
  name text not null default '' check (char_length(name) <= 160),
  company text not null default '' check (char_length(company) <= 160),
  status text not null default 'pending' check (status in ('pending', 'sent', 'delivered', 'bounced', 'failed')),
  resend_id text unique check (public.text_len_ok(resend_id, 1, 120)),
  -- O resumo do token do link de descadastro deste destinatário.
  unsubscribe_hash text unique check (public.text_len_ok(unsubscribe_hash, 64, 64)),
  error text not null default '' check (char_length(error) <= 300),
  sent_at timestamptz,
  delivered_at timestamptz,
  opened_at timestamptz,
  clicked_at timestamptz,
  bounced_at timestamptz,
  complained_at timestamptz,
  unsubscribed_at timestamptz,
  unique (campaign_id, email)
);

create table public.marketing_campaign_clicks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  campaign_id uuid not null references public.marketing_campaigns (id) on delete cascade,
  recipient_id uuid not null references public.marketing_campaign_recipients (id) on delete cascade,
  url text not null check (char_length(url) between 1 and 2048),
  at timestamptz not null default now()
);

create table public.marketing_unsubscribes (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email text not null check (char_length(email) between 3 and 254),
  campaign_id uuid references public.marketing_campaigns (id) on delete set null,
  at timestamptz not null default now(),
  primary key (organization_id, email)
);

create index marketing_email_templates_organization_idx on public.marketing_email_templates (organization_id, updated_at desc);
create index marketing_campaigns_organization_idx on public.marketing_campaigns (organization_id, updated_at desc);
create index marketing_campaigns_due_idx on public.marketing_campaigns (scheduled_at) where status = 'scheduled';
create index marketing_campaign_recipients_campaign_idx on public.marketing_campaign_recipients (campaign_id, status);
create index marketing_campaign_recipients_pending_idx on public.marketing_campaign_recipients (campaign_id) where status = 'pending';
create index marketing_campaign_recipients_client_idx on public.marketing_campaign_recipients (client_id) where client_id is not null;
create index marketing_campaign_clicks_campaign_idx on public.marketing_campaign_clicks (campaign_id, url);
create index marketing_campaign_clicks_recipient_idx on public.marketing_campaign_clicks (recipient_id);
create index marketing_unsubscribes_campaign_idx on public.marketing_unsubscribes (campaign_id) where campaign_id is not null;

alter table public.marketing_email_templates enable row level security;
alter table public.marketing_campaigns enable row level security;
alter table public.marketing_campaign_recipients enable row level security;
alter table public.marketing_campaign_clicks enable row level security;
alter table public.marketing_unsubscribes enable row level security;

create policy marketing_email_templates_select on public.marketing_email_templates for select to authenticated using (public.is_member(organization_id));
create policy marketing_email_templates_insert on public.marketing_email_templates for insert to authenticated with check (public.can_write(organization_id));
create policy marketing_email_templates_update on public.marketing_email_templates for update to authenticated using (public.can_write(organization_id)) with check (public.can_write(organization_id));
create policy marketing_email_templates_delete on public.marketing_email_templates for delete to authenticated using (public.can_write(organization_id));

-- A campanha é da equipe enquanto não sai; disparar, contar e marcar a situação é do servidor. A policy de escrita
-- só deixa mexer em rascunho e agendada, para ninguém editar o que já foi.
create policy marketing_campaigns_select on public.marketing_campaigns for select to authenticated using (public.is_member(organization_id));
create policy marketing_campaigns_insert on public.marketing_campaigns for insert to authenticated
  with check (public.can_write(organization_id) and status in ('draft', 'scheduled'));
create policy marketing_campaigns_update on public.marketing_campaigns for update to authenticated
  using (public.can_write(organization_id) and status in ('draft', 'scheduled'))
  with check (public.can_write(organization_id) and status in ('draft', 'scheduled'));
create policy marketing_campaigns_delete on public.marketing_campaigns for delete to authenticated
  using (public.can_write(organization_id) and status in ('draft', 'scheduled', 'failed'));

create policy marketing_campaign_recipients_select on public.marketing_campaign_recipients for select to authenticated using (public.is_member(organization_id));
create policy marketing_campaign_clicks_select on public.marketing_campaign_clicks for select to authenticated using (public.is_member(organization_id));
create policy marketing_unsubscribes_select on public.marketing_unsubscribes for select to authenticated using (public.is_member(organization_id));

create trigger marketing_email_templates_set_updated_at before update on public.marketing_email_templates for each row execute function public.set_updated_at();
create trigger marketing_campaigns_set_updated_at before update on public.marketing_campaigns for each row execute function public.set_updated_at();

create trigger marketing_campaign_recipients_campaign_same_organization before insert or update of campaign_id, organization_id on public.marketing_campaign_recipients
  for each row execute function public.assert_same_organization('marketing_campaigns', 'campaign_id');
create trigger marketing_campaign_recipients_client_same_organization before insert or update of client_id, organization_id on public.marketing_campaign_recipients
  for each row execute function public.assert_same_organization('clients', 'client_id');
create trigger marketing_campaign_clicks_recipient_same_organization before insert or update of recipient_id, organization_id on public.marketing_campaign_clicks
  for each row execute function public.assert_same_organization('marketing_campaign_recipients', 'recipient_id');

-- Os números de cada campanha, lidos dos destinatários e dos cliques.
create view public.marketing_campaign_stats
with (security_invoker = true) as
  select
    r.campaign_id,
    r.organization_id,
    count(*)::integer as recipients,
    count(*) filter (where r.status = 'delivered' or r.opened_at is not null or r.clicked_at is not null)::integer as delivered,
    count(r.opened_at)::integer as opens,
    count(r.clicked_at)::integer as clicks,
    count(*) filter (where r.status = 'bounced')::integer as bounces,
    count(r.unsubscribed_at)::integer as unsubscribes,
    count(r.complained_at)::integer as spam,
    count(*) filter (where r.status = 'pending')::integer as pending,
    count(*) filter (where r.status = 'failed')::integer as failed
  from public.marketing_campaign_recipients r
  group by r.campaign_id, r.organization_id;

-- O descadastro pelo link do e-mail: marca o destinatário e guarda o e-mail na lista de quem não quer mais. Só o
-- servidor chama, depois de achar o destinatário pelo resumo do token.
create or replace function public.unsubscribe_marketing_email(p_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient public.marketing_campaign_recipients;
begin
  select * into v_recipient from public.marketing_campaign_recipients where unsubscribe_hash = p_token_hash;
  if not found then raise exception 'Link de descadastro inválido'; end if;

  update public.marketing_campaign_recipients set unsubscribed_at = coalesce(unsubscribed_at, now()) where id = v_recipient.id;
  insert into public.marketing_unsubscribes (organization_id, email, campaign_id)
  values (v_recipient.organization_id, lower(v_recipient.email), v_recipient.campaign_id)
  on conflict (organization_id, email) do nothing;

  return jsonb_build_object('organization_id', v_recipient.organization_id, 'email', v_recipient.email);
end;
$$;

revoke execute on function public.unsubscribe_marketing_email(text) from public, anon, authenticated;
grant execute on function public.unsubscribe_marketing_email(text) to service_role;
grant select on public.marketing_campaign_stats to authenticated;
