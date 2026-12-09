-- O NPS no banco (2026-12-09, a pedido: "ligar NPS e e-mail marketing ao banco"). As telas já existiam sobre dados de
-- exemplo; aqui nasce o domínio que elas leem:
--
--   * pesquisas: as perguntas, os agradecimentos por grupo e o link aberto (opcional, com token próprio);
--   * regras de disparo: depois de qual evento, para quais tipos de projeto, por qual canal, com espera, horário de
--     silêncio, lembrete e carência;
--   * envios: cada pesquisa que vai (ou foi) para um cliente, com o link pessoal de uma resposta só. Os envios das
--     regras nascem aqui mesmo, pelos gatilhos dos eventos (projeto concluído, entrega aprovada, última parcela paga),
--     para valer igual na web, no aplicativo e na API; quem entrega é o servidor, quando a hora chega;
--   * respostas: a nota, as respostas e o comentário, gravados só pela função pública `submit_nps_response`;
--   * tratativas: o atendimento de quem deu nota baixa, aberto sozinho para detratores, com a linha do tempo.
--
-- O tipo de projeto (site, app, marca, loja, suporte) não existia no projeto: `project_service_line` lê o nome, as
-- etiquetas e as ferramentas e vira a coluna gerada `projects.service_line`, usada nas regras e no recorte do painel.

create or replace function public.project_service_line(p_name text, p_tags text[], p_tools public.project_tool[])
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_text text := lower(coalesce(p_name, '') || ' ' || array_to_string(coalesce(p_tags, '{}'), ' '));
  v_tools text[] := coalesce(p_tools::text[], '{}');
begin
  if v_text ~ '(suporte|manuten|sustenta|support)' then return 'support'; end if;
  if v_tools && array['woocommerce'] or v_text ~ '(e-?commerce|loja|shop|marketplace)' then return 'ecommerce'; end if;
  if v_tools && array['flutter', 'dart', 'kotlin', 'swift'] or v_text ~ '(\mapp\M|aplicativo|mobile)' then return 'app'; end if;
  if v_text ~ '(marca|branding|identidade|logo|embalag)'
    or (cardinality(v_tools) > 0 and v_tools <@ array['figma', 'adobexd', 'adobeillustrator', 'adobephotoshop', 'canva', 'adobepremierepro', 'after-effects'] and v_text !~ '(site|web|portal|blog)') then
    return 'branding';
  end if;
  return 'site';
end;
$$;

alter table public.projects
  add column service_line text generated always as (public.project_service_line(name, tags, tools)) stored;

create table public.nps_surveys (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  status text not null default 'draft' check (status in ('active', 'paused', 'draft', 'archived')),
  services text[] not null default array['site', 'app', 'branding', 'ecommerce', 'support']
    check (services <@ array['site', 'app', 'branding', 'ecommerce', 'support']),
  intro text not null default '' check (char_length(intro) <= 600),
  -- As perguntas, na ordem, no formato de `features/nps/types.ts` (`Question`).
  questions jsonb not null default '[]'::jsonb check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) <= 20),
  -- O agradecimento de cada grupo: { "promoter": { "title", "text" }, "passive": ..., "detractor": ... }.
  thanks jsonb not null default '{}'::jsonb check (jsonb_typeof(thanks) = 'object'),
  testimonial boolean not null default true,
  public_link boolean not null default false,
  accent text not null default '#0a84ff' check (accent ~ '^#[0-9a-fA-F]{6}$'),
  -- O link aberto: só o resumo do token, que o servidor deriva da pesquisa e da versão.
  link_token_hash text unique check (public.text_len_ok(link_token_hash, 64, 64)),
  link_token_version integer not null default 1 check (link_token_version > 0),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table public.nps_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  active boolean not null default true,
  survey_id uuid not null references public.nps_surveys (id) on delete cascade,
  services text[] not null default array['site', 'app', 'branding', 'ecommerce', 'support']
    check (cardinality(services) > 0 and services <@ array['site', 'app', 'branding', 'ecommerce', 'support']),
  event text not null check (event in ('projectDone', 'deliveryApproved', 'chargePaid', 'supportCheck')),
  delay_hours integer not null default 24 check (delay_hours between 0 and 4320),
  channel text not null default 'email' check (channel in ('email', 'whatsapp')),
  message text not null default '' check (char_length(message) <= 300),
  reminder_hours integer check (reminder_hours between 1 and 720),
  quiet_from text not null default '20:00' check (quiet_from ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  quiet_to text not null default '08:00' check (quiet_to ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  cooldown_days integer not null default 90 check (cooldown_days between 0 and 365),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.nps_sends (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  rule_id uuid references public.nps_rules (id) on delete set null,
  survey_id uuid not null references public.nps_surveys (id) on delete cascade,
  client_id uuid references public.clients (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  -- O contato e o projeto como estavam no envio: a pesquisa segue legível se o cadastro mudar ou sair.
  contact_name text not null check (char_length(contact_name) between 1 and 160),
  contact_company text not null default '' check (char_length(contact_company) <= 160),
  contact_email text check (public.text_len_ok(contact_email, 3, 254)),
  contact_phone text check (public.text_len_ok(contact_phone, 8, 20)),
  project_name text not null default '' check (char_length(project_name) <= 160),
  project_reference text not null default '' check (char_length(project_reference) <= 40),
  service text not null default 'site' check (service in ('site', 'app', 'branding', 'ecommerce', 'support')),
  channel text not null check (channel in ('email', 'whatsapp', 'link')),
  message text not null default '' check (char_length(message) <= 300),
  scheduled_at timestamptz not null default now(),
  sent_at timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled', 'sent', 'delivered', 'read', 'answered', 'failed', 'cancelled')),
  reminded boolean not null default false,
  reminded_at timestamptz,
  error text not null default '' check (char_length(error) <= 300),
  -- O id da entrega no Resend ou da mensagem na caixa de entrada, por onde a situação avança.
  delivery_id text check (public.text_len_ok(delivery_id, 1, 120)),
  token_hash text unique check (public.text_len_ok(token_hash, 64, 64)),
  token_version integer not null default 1 check (token_version > 0),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.nps_responses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  survey_id uuid not null references public.nps_surveys (id) on delete cascade,
  send_id uuid unique references public.nps_sends (id) on delete set null,
  client_id uuid references public.clients (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  respondent_name text not null default '' check (char_length(respondent_name) <= 160),
  respondent_email text check (public.text_len_ok(respondent_email, 3, 254)),
  respondent_company text not null default '' check (char_length(respondent_company) <= 160),
  project_name text not null default '' check (char_length(project_name) <= 160),
  project_reference text not null default '' check (char_length(project_reference) <= 40),
  service text not null default 'site' check (service in ('site', 'app', 'branding', 'ecommerce', 'support')),
  channel text not null check (channel in ('email', 'whatsapp', 'link')),
  sent_at timestamptz,
  answered_at timestamptz not null default now(),
  score integer not null check (score between 0 and 10),
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  comment text not null default '' check (char_length(comment) <= 2000),
  themes text[] not null default '{}' check (public.text_array_ok(themes, 12, 40))
);

create table public.nps_treatments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  response_id uuid not null unique references public.nps_responses (id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'contacted', 'review', 'adjustment', 'resolved', 'noReply')),
  owner_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  due_at timestamptz not null default now() + interval '24 hours',
  first_contact_at timestamptz,
  closed_at timestamptz,
  recovered boolean,
  updated_at timestamptz not null default now(),
  check ((status in ('resolved', 'noReply')) = (closed_at is not null)),
  check (recovered is null or status = 'resolved')
);

create table public.nps_treatment_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  treatment_id uuid not null references public.nps_treatments (id) on delete cascade,
  at timestamptz not null default now(),
  actor_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('created', 'note', 'contact', 'status', 'owner')),
  text text not null check (char_length(text) between 1 and 2000)
);

create index nps_surveys_organization_idx on public.nps_surveys (organization_id, status, updated_at desc);
create index nps_rules_organization_idx on public.nps_rules (organization_id, event) where active;
create index nps_rules_survey_idx on public.nps_rules (survey_id);
create index nps_sends_organization_idx on public.nps_sends (organization_id, scheduled_at desc);
create index nps_sends_due_idx on public.nps_sends (scheduled_at) where status = 'scheduled';
create index nps_sends_reminder_idx on public.nps_sends (sent_at) where status in ('sent', 'delivered', 'read') and not reminded;
create index nps_sends_survey_idx on public.nps_sends (survey_id);
create index nps_sends_client_idx on public.nps_sends (client_id) where client_id is not null;
create index nps_sends_project_idx on public.nps_sends (project_id) where project_id is not null;
create index nps_sends_delivery_idx on public.nps_sends (delivery_id) where delivery_id is not null;
create unique index nps_sends_rule_project_idx on public.nps_sends (rule_id, project_id) where rule_id is not null and project_id is not null;
create index nps_responses_organization_idx on public.nps_responses (organization_id, answered_at desc);
create index nps_responses_survey_idx on public.nps_responses (survey_id);
create index nps_responses_client_idx on public.nps_responses (client_id, answered_at desc) where client_id is not null;
create index nps_responses_project_idx on public.nps_responses (project_id) where project_id is not null;
create index nps_treatments_organization_idx on public.nps_treatments (organization_id, status, created_at desc);
create index nps_treatments_owner_idx on public.nps_treatments (owner_id) where owner_id is not null;
create index nps_treatment_events_treatment_idx on public.nps_treatment_events (treatment_id, at);

alter table public.nps_surveys enable row level security;
alter table public.nps_rules enable row level security;
alter table public.nps_sends enable row level security;
alter table public.nps_responses enable row level security;
alter table public.nps_treatments enable row level security;
alter table public.nps_treatment_events enable row level security;

create policy nps_surveys_select on public.nps_surveys for select to authenticated using (public.is_member(organization_id));
create policy nps_surveys_insert on public.nps_surveys for insert to authenticated with check (public.can_write(organization_id));
create policy nps_surveys_update on public.nps_surveys for update to authenticated using (public.can_write(organization_id)) with check (public.can_write(organization_id));
create policy nps_surveys_delete on public.nps_surveys for delete to authenticated using (public.can_write(organization_id));

create policy nps_rules_select on public.nps_rules for select to authenticated using (public.is_member(organization_id));
create policy nps_rules_insert on public.nps_rules for insert to authenticated with check (public.can_write(organization_id));
create policy nps_rules_update on public.nps_rules for update to authenticated using (public.can_write(organization_id)) with check (public.can_write(organization_id));
create policy nps_rules_delete on public.nps_rules for delete to authenticated using (public.can_write(organization_id));

-- O envio à mão nasce pela equipe; a entrega, a situação e o token são do servidor.
create policy nps_sends_select on public.nps_sends for select to authenticated using (public.is_member(organization_id));
create policy nps_sends_insert on public.nps_sends for insert to authenticated
  with check (public.can_write(organization_id) and created_by = (select auth.uid()));
create policy nps_sends_update on public.nps_sends for update to authenticated using (public.can_write(organization_id)) with check (public.can_write(organization_id));

-- A resposta é do cliente: só a função pública grava.
create policy nps_responses_select on public.nps_responses for select to authenticated using (public.is_member(organization_id));
create policy nps_responses_delete on public.nps_responses for delete to authenticated using (public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));

create policy nps_treatments_select on public.nps_treatments for select to authenticated using (public.is_member(organization_id));
create policy nps_treatments_insert on public.nps_treatments for insert to authenticated with check (public.can_write(organization_id));
create policy nps_treatments_update on public.nps_treatments for update to authenticated using (public.can_write(organization_id)) with check (public.can_write(organization_id));

create policy nps_treatment_events_select on public.nps_treatment_events for select to authenticated using (public.is_member(organization_id));
create policy nps_treatment_events_insert on public.nps_treatment_events for insert to authenticated
  with check (public.can_write(organization_id) and actor_id = (select auth.uid()));

create trigger nps_surveys_set_updated_at before update on public.nps_surveys for each row execute function public.set_updated_at();
create trigger nps_rules_set_updated_at before update on public.nps_rules for each row execute function public.set_updated_at();
create trigger nps_sends_set_updated_at before update on public.nps_sends for each row execute function public.set_updated_at();
create trigger nps_treatments_set_updated_at before update on public.nps_treatments for each row execute function public.set_updated_at();

create trigger nps_rules_survey_same_organization before insert or update of survey_id, organization_id on public.nps_rules
  for each row execute function public.assert_same_organization('nps_surveys', 'survey_id');
create trigger nps_sends_survey_same_organization before insert or update of survey_id, organization_id on public.nps_sends
  for each row execute function public.assert_same_organization('nps_surveys', 'survey_id');
create trigger nps_sends_rule_same_organization before insert or update of rule_id, organization_id on public.nps_sends
  for each row execute function public.assert_same_organization('nps_rules', 'rule_id');
create trigger nps_sends_client_same_organization before insert or update of client_id, organization_id on public.nps_sends
  for each row execute function public.assert_same_organization('clients', 'client_id');
create trigger nps_sends_project_same_organization before insert or update of project_id, organization_id on public.nps_sends
  for each row execute function public.assert_same_organization('projects', 'project_id');
create trigger nps_treatments_response_same_organization before insert or update of response_id, organization_id on public.nps_treatments
  for each row execute function public.assert_same_organization('nps_responses', 'response_id');
create trigger nps_treatment_events_treatment_same_organization before insert or update of treatment_id, organization_id on public.nps_treatment_events
  for each row execute function public.assert_same_organization('nps_treatments', 'treatment_id');

-- A hora do envio respeitando o silêncio da regra, no fuso da casa: dentro da janela, espera o fim dela.
create or replace function public.nps_after_quiet(p_at timestamptz, p_from text, p_to text)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
declare
  v_local timestamp := p_at at time zone 'America/Sao_Paulo';
  v_time time := v_local::time;
  v_from time := p_from::time;
  v_to time := p_to::time;
  v_quiet boolean;
  v_end timestamp;
begin
  if v_from = v_to then return p_at; end if;
  v_quiet := case when v_from < v_to then v_time >= v_from and v_time < v_to else v_time >= v_from or v_time < v_to end;
  if not v_quiet then return p_at; end if;
  v_end := v_local::date + v_to;
  if v_end <= v_local then v_end := v_end + interval '1 day'; end if;
  return v_end at time zone 'America/Sao_Paulo';
end;
$$;

-- Os envios das regras de um evento para um projeto: uma vez por regra e projeto, respeitando o tipo de projeto, a
-- carência de quem respondeu há pouco e o silêncio. Sem e-mail ou telefone para o canal, o envio nasce como falha
-- dizendo o que falta, para a equipe ver na fila em vez de a pesquisa sumir.
create or replace function public.enqueue_nps_sends(p_project_id uuid, p_event text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project record;
  v_rule record;
  v_count integer := 0;
  v_missing text;
begin
  select p.id, p.organization_id, p.name, p.reference, p.service_line, c.id as client_id, c.name as client_name,
    coalesce(c.company, '') as company, c.email, c.phone
  into v_project
  from public.projects p
  join public.clients c on c.id = p.client_id
  where p.id = p_project_id;
  if not found then return 0; end if;

  for v_rule in
    select r.*, s.status as survey_status
    from public.nps_rules r
    join public.nps_surveys s on s.id = r.survey_id
    where r.organization_id = v_project.organization_id
      and r.active and r.event = p_event and s.status = 'active'
      and v_project.service_line = any (r.services)
  loop
    if v_rule.cooldown_days > 0 and exists (
      select 1 from public.nps_responses
      where client_id = v_project.client_id and answered_at > now() - make_interval(days => v_rule.cooldown_days)
    ) then
      continue;
    end if;

    v_missing := case
      when v_rule.channel = 'email' and coalesce(v_project.email, '') = '' then 'O cliente não tem e-mail no cadastro.'
      when v_rule.channel = 'whatsapp' and coalesce(v_project.phone, '') = '' then 'O cliente não tem telefone no cadastro.'
    end;

    insert into public.nps_sends (
      organization_id, rule_id, survey_id, client_id, project_id, contact_name, contact_company, contact_email, contact_phone,
      project_name, project_reference, service, channel, message, scheduled_at, status, error
    ) values (
      v_project.organization_id, v_rule.id, v_rule.survey_id, v_project.client_id, v_project.id, left(v_project.client_name, 160),
      left(v_project.company, 160), nullif(v_project.email, ''), case when v_project.phone ~ '^\d{10,11}$' then '55' || v_project.phone else nullif(left(regexp_replace(coalesce(v_project.phone, ''), '[^0-9]', '', 'g'), 20), '') end,
      left(v_project.name, 160), left(v_project.reference, 40), v_project.service_line, v_rule.channel, v_rule.message,
      public.nps_after_quiet(now() + make_interval(hours => v_rule.delay_hours), v_rule.quiet_from, v_rule.quiet_to),
      case when v_missing is null then 'scheduled' else 'failed' end, coalesce(v_missing, '')
    )
    on conflict (rule_id, project_id) where rule_id is not null and project_id is not null do nothing;
    if found then v_count := v_count + 1; end if;
  end loop;

  return v_count;
end;
$$;

create or replace function public.nps_on_project_done()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'done' and old.status is distinct from 'done' and new.client_id is not null then
    perform public.enqueue_nps_sends(new.id, 'projectDone');
    perform public.enqueue_nps_sends(new.id, 'supportCheck');
  end if;
  return new;
end;
$$;

create or replace function public.nps_on_approval_approved()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    perform public.enqueue_nps_sends(new.project_id, 'deliveryApproved');
  end if;
  return new;
end;
$$;

-- A última parcela de uma cobrança de entrada ligada a projeto: quando nenhuma outra fica em aberto.
create or replace function public.nps_on_installment_paid()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project uuid;
begin
  if new.paid_at is null or old.paid_at is not null then return new; end if;
  select c.project_id into v_project
  from public.charges c
  where c.id = new.charge_id and c.direction = 'incoming' and c.cancelled_at is null and c.project_id is not null;
  if v_project is null then return new; end if;
  if exists (select 1 from public.charge_installments where charge_id = new.charge_id and paid_at is null) then return new; end if;
  perform public.enqueue_nps_sends(v_project, 'chargePaid');
  return new;
end;
$$;

create trigger projects_enqueue_nps after update of status on public.projects
  for each row execute function public.nps_on_project_done();
create trigger approval_requests_enqueue_nps after update of status on public.approval_requests
  for each row execute function public.nps_on_approval_approved();
create trigger charge_installments_enqueue_nps after update of paid_at on public.charge_installments
  for each row execute function public.nps_on_installment_paid();

-- A resposta do cliente, pelo link pessoal do envio ou pelo link aberto da pesquisa. Uma resposta por envio; nota de
-- detrator abre a tratativa com prazo de 24 horas. Só o servidor chama, com a chave secreta, depois de conferir as
-- respostas contra as perguntas.
create or replace function public.submit_nps_response(
  p_token_hash text,
  p_score integer,
  p_answers jsonb,
  p_comment text,
  p_themes text[],
  p_name text default '',
  p_email text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_send public.nps_sends;
  v_survey public.nps_surveys;
  v_response uuid;
  v_treatment uuid;
begin
  if p_score is null or p_score < 0 or p_score > 10 then raise exception 'Nota inválida'; end if;

  select * into v_send from public.nps_sends where token_hash = p_token_hash for update;
  if found then
    if v_send.status = 'answered' then raise exception 'Essa pesquisa já foi respondida'; end if;
    if v_send.status = 'cancelled' then raise exception 'Esse envio foi cancelado'; end if;
    select * into v_survey from public.nps_surveys where id = v_send.survey_id;
    insert into public.nps_responses (
      organization_id, survey_id, send_id, client_id, project_id, respondent_name, respondent_email, respondent_company,
      project_name, project_reference, service, channel, sent_at, score, answers, comment, themes
    ) values (
      v_send.organization_id, v_send.survey_id, v_send.id, v_send.client_id, v_send.project_id, v_send.contact_name,
      v_send.contact_email, v_send.contact_company, v_send.project_name, v_send.project_reference, v_send.service, v_send.channel,
      coalesce(v_send.sent_at, v_send.scheduled_at), p_score, coalesce(p_answers, '{}'::jsonb), left(coalesce(p_comment, ''), 2000),
      coalesce(p_themes, '{}')
    ) returning id into v_response;
    update public.nps_sends set status = 'answered' where id = v_send.id;
  else
    select * into v_survey from public.nps_surveys where link_token_hash = p_token_hash and public_link and status = 'active';
    if not found then raise exception 'Pesquisa não encontrada'; end if;
    insert into public.nps_responses (
      organization_id, survey_id, respondent_name, respondent_email, service, channel, score, answers, comment, themes
    ) values (
      v_survey.organization_id, v_survey.id, left(coalesce(p_name, ''), 160), nullif(left(coalesce(p_email, ''), 254), ''),
      coalesce(v_survey.services[1], 'site'), 'link', p_score, coalesce(p_answers, '{}'::jsonb), left(coalesce(p_comment, ''), 2000),
      coalesce(p_themes, '{}')
    ) returning id into v_response;
  end if;

  if p_score <= 6 then
    insert into public.nps_treatments (organization_id, response_id)
    values (v_survey.organization_id, v_response)
    returning id into v_treatment;
    insert into public.nps_treatment_events (organization_id, treatment_id, kind, text)
    values (v_survey.organization_id, v_treatment, 'created', 'Tratativa aberta sozinha pela nota ' || p_score || '.');
  end if;

  return jsonb_build_object('response_id', v_response, 'organization_id', v_survey.organization_id, 'treatment_id', v_treatment);
end;
$$;

revoke execute on function public.project_service_line(text, text[], public.project_tool[]) from public, anon;
revoke execute on function public.nps_after_quiet(timestamptz, text, text) from public, anon;
revoke execute on function public.enqueue_nps_sends(uuid, text) from public, anon, authenticated;
revoke execute on function public.nps_on_project_done() from public, anon, authenticated;
revoke execute on function public.nps_on_approval_approved() from public, anon, authenticated;
revoke execute on function public.nps_on_installment_paid() from public, anon, authenticated;
revoke execute on function public.submit_nps_response(text, integer, jsonb, text, text[], text, text) from public, anon, authenticated;

grant execute on function public.project_service_line(text, text[], public.project_tool[]) to authenticated, service_role;
grant execute on function public.nps_after_quiet(timestamptz, text, text) to authenticated, service_role;
grant execute on function public.submit_nps_response(text, integer, jsonb, text, text[], text, text) to service_role;
