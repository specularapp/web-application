-- Os fluxos de conversa do Marketing no banco (2026-12-06, a pedido: "quero que o fluxo seja funcional", na opção
-- "editor + salvar + testar"). Até aqui eles viviam só na tela, com dados de exemplo.
--
-- Um fluxo guarda a cópia de trabalho (`steps` e `edges`, o que o construtor mostra e salva sozinho) e a publicada
-- (`published_steps` e `published_edges`, a que roda quando houver motor): publicar copia uma na outra, como o
-- ManyChat, e a tela diz quando há mudança não publicada. Os passos são JSON, porque o desenho deles é do construtor
-- e muda com ele; o servidor fecha o formato pelo zod antes de gravar e o banco limita o tamanho.
--
-- As execuções guardam as conversas do simulador (modo `test`), com os passos visitados, e já aceitam o modo `live`
-- para quando o motor rodar no WhatsApp e no Instagram. Quem grava o teste é a própria tela, pela action, então a
-- escrita é pelo `can_write`; a execução não muda depois de gravada (sem `update`).
--
-- Escrita separada em insert, update e delete, nunca `for all`.

create type public.flow_status as enum ('draft', 'live', 'paused');

create table public.marketing_flows (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  folder text not null default 'Geral' check (char_length(btrim(folder)) between 1 and 40),
  status public.flow_status not null default 'draft',
  steps jsonb not null default '[]'::jsonb check (jsonb_typeof(steps) = 'array' and pg_column_size(steps) < 600000),
  edges jsonb not null default '[]'::jsonb check (jsonb_typeof(edges) = 'array' and pg_column_size(edges) < 200000),
  published_steps jsonb check (published_steps is null or jsonb_typeof(published_steps) = 'array'),
  published_edges jsonb check (published_edges is null or jsonb_typeof(published_edges) = 'array'),
  published_at timestamptz,
  -- Os números dos últimos 30 dias, que o motor vai alimentar; por ora começam zerados.
  entered integer not null default 0 check (entered >= 0),
  completed integer not null default 0 check (completed >= 0),
  stats jsonb not null default '{}'::jsonb check (jsonb_typeof(stats) = 'object'),
  -- O nome de quem criou, guardado na hora, para a lista não depender de quem ainda está na equipe.
  created_by uuid references auth.users (id) on delete set null,
  created_by_name text not null default '' check (char_length(created_by_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Rascunho nunca publicado não fica no ar nem pausado.
  constraint marketing_flows_status_needs_publish check (status = 'draft' or published_at is not null)
);

create index marketing_flows_organization_idx on public.marketing_flows (organization_id, updated_at desc);

create trigger marketing_flows_set_updated_at
  before update on public.marketing_flows
  for each row execute function public.set_updated_at();

alter table public.marketing_flows enable row level security;

create policy marketing_flows_select on public.marketing_flows
  for select to authenticated using (public.is_member(organization_id));
create policy marketing_flows_insert on public.marketing_flows
  for insert to authenticated with check (public.can_write(organization_id));
create policy marketing_flows_update on public.marketing_flows
  for update to authenticated using (public.can_write(organization_id)) with check (public.can_write(organization_id));
create policy marketing_flows_delete on public.marketing_flows
  for delete to authenticated using (public.can_write(organization_id));

grant select, insert, update, delete on public.marketing_flows to authenticated;
grant all on public.marketing_flows to service_role;

create table public.marketing_flow_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  flow_id uuid not null references public.marketing_flows (id) on delete cascade,
  mode text not null default 'test' check (mode in ('test', 'live')),
  status text not null check (status in ('completed', 'waiting', 'stopped')),
  -- Quem conversou: no teste, quem testou; ao vivo, o @ ou o número do contato.
  contact text not null default '' check (char_length(contact) <= 120),
  -- Os passos visitados, em ordem: o id, o tipo, o nome e o que aconteceu.
  steps jsonb not null default '[]'::jsonb check (jsonb_typeof(steps) = 'array' and pg_column_size(steps) < 200000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index marketing_flow_runs_flow_idx on public.marketing_flow_runs (flow_id, created_at desc);

alter table public.marketing_flow_runs enable row level security;

create policy marketing_flow_runs_select on public.marketing_flow_runs
  for select to authenticated using (public.is_member(organization_id));
create policy marketing_flow_runs_insert on public.marketing_flow_runs
  for insert to authenticated with check (public.can_write(organization_id));
create policy marketing_flow_runs_delete on public.marketing_flow_runs
  for delete to authenticated using (public.can_write(organization_id));

grant select, insert, delete on public.marketing_flow_runs to authenticated;
grant all on public.marketing_flow_runs to service_role;
