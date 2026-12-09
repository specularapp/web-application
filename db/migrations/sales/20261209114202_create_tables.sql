-- Venda de ponta a ponta (2026-12-09, a pedido: "quando acontece uma venda para um cliente, veja a lógica do ERP do
-- SAP B1 [...] até mesmo no recebimento por cliente"). O caminho é o do B1, com os nomes da casa:
--
--   orçamento aprovado → pedido de venda → entrega → nota fiscal de saída → título a receber → recebimento
--                                                   ↘ devolução (nota de crédito)
--
-- Cada documento nasce do anterior copiando o que ainda está em aberto nele, linha a linha: o pedido guarda quanto
-- de cada linha já foi entregue e faturado (o "em aberto" do B1), e é isso que permite entregar e faturar aos
-- poucos. O estoque é o do B1 reduzido ao que uma pequena empresa usa: em estoque, comprometido pelos pedidos
-- abertos e disponível; quem baixa é a entrega (ou a nota avulsa, que não tem entrega antes).
--
-- A nota é registrada aqui e espera a conciliação fiscal (número, série, chave ou código de verificação que a
-- prefeitura ou a Sefaz devolvem). O título a receber nasce junto, porque a dívida do cliente existe desde a venda.
--
-- O recebimento é por cliente, como o do B1: um valor que entrou numa conta, repartido entre as parcelas em aberto
-- daquele cliente, com baixa parcial, juros e desconto por parcela. O que sobra vira crédito do cliente
-- (adiantamento), e o crédito paga parcelas depois. Estornar nunca apaga: marca o documento e devolve cada efeito.
--
-- Toda escrita passa pelas funções deste arquivo, que travam as linhas e fazem tudo de uma vez; as tabelas só têm
-- policy de leitura. É a regra da casa para o que o cliente não pode escrever solto, e é o que deixa a web e o
-- aplicativo com a mesma regra.

-- 1. Tabelas e colunas -------------------------------------------------------------------------------------------

create type public.sales_invoice_kind as enum ('nfse', 'nfe');
create type public.sales_invoice_status as enum ('awaiting', 'authorized', 'rejected', 'cancelled');
create type public.stock_movement_kind as enum (
  'opening', 'adjustment', 'delivery', 'delivery_reversal', 'invoice', 'invoice_reversal', 'return'
);

-- O que a nota precisa saber do cliente e o que o B1 confere antes de vender a prazo.
alter table public.clients
  add column document text check (document is null or document ~ '^(\d{11}|\d{14})$'),
  add column credit_limit bigint check (credit_limit is null or credit_limit between 0 and 999999999999);

-- O item controla estoque quando tem saldo (o trio saldo, capacidade e mínimo do catálogo); serviço nunca tem.
-- A capacidade deixa de travar o saldo: uma devolução pode passar dela, e recusar a mercadoria que voltou seria
-- mentir sobre o que está na prateleira. Ela segue como referência, como o estoque máximo do B1.
alter table public.catalog_items
  add column track_stock boolean generated always as (stock_quantity is not null) stored,
  drop constraint catalog_items_stock_bounds,
  add constraint catalog_items_stock_bounds check (stock_capacity is null or stock_minimum <= stock_capacity);

create table public.sales_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  reference text not null default '',
  title text not null check (char_length(title) between 2 and 120),
  client_id uuid references public.clients (id) on delete set null,
  client_name text not null check (char_length(client_name) between 2 and 80),
  client_company text check (public.text_len_ok(client_company, 1, 80)),
  client_email text check (public.text_len_ok(client_email, 3, 120)),
  client_document text check (client_document is null or client_document ~ '^(\d{11}|\d{14})$'),
  client_avatar_url text check (public.text_len_ok(client_avatar_url, 1, 500)),
  owner_id uuid references auth.users (id) on delete set null,
  quote_id uuid references public.quotes (id) on delete set null,
  issued_on date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  delivery_date date,
  discount bigint not null default 0 check (discount between 0 and 999999999999),
  installments smallint not null default 1 check (installments between 1 and 48),
  payment_method public.payment_method not null default 'pix',
  notes text not null default '' check (char_length(notes) <= 2000),
  production_started_at timestamptz,
  -- Fechar é o "fechar" do B1: o que falta entregar e faturar deixa de ser devido, e o comprometido do estoque sai.
  closed_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text check (public.text_len_ok(cancel_reason, 1, 300)),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, reference)
);

create table public.sales_order_lines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  order_id uuid not null references public.sales_orders (id) on delete cascade,
  position smallint not null default 0 check (position >= 0),
  catalog_item_id uuid references public.catalog_items (id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 300),
  unit public.catalog_unit not null default 'unit',
  quantity numeric(12, 3) not null check (quantity > 0 and quantity <= 1000000),
  unit_price bigint not null check (unit_price between 0 and 999999999999),
  -- Copiado do item na hora do pedido: desligar o controle no catálogo depois não pode soltar o que já foi reservado.
  track_stock boolean not null default false,
  delivered_quantity numeric(12, 3) not null default 0,
  invoiced_quantity numeric(12, 3) not null default 0,
  created_at timestamptz not null default now(),
  constraint sales_order_lines_delivered check (delivered_quantity between 0 and quantity),
  constraint sales_order_lines_invoiced check (invoiced_quantity between 0 and quantity),
  constraint sales_order_lines_whole_stock check (not track_stock or quantity = trunc(quantity))
);

create table public.sales_deliveries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  reference text not null default '',
  order_id uuid not null references public.sales_orders (id) on delete restrict,
  delivered_on date not null,
  note text not null default '' check (char_length(note) <= 300),
  cancelled_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, reference)
);

create table public.sales_delivery_lines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  delivery_id uuid not null references public.sales_deliveries (id) on delete cascade,
  order_line_id uuid not null references public.sales_order_lines (id) on delete restrict,
  quantity numeric(12, 3) not null check (quantity > 0 and quantity <= 1000000),
  unique (delivery_id, order_line_id)
);

create table public.sales_invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  reference text not null default '',
  kind public.sales_invoice_kind not null,
  status public.sales_invoice_status not null default 'awaiting',
  order_id uuid references public.sales_orders (id) on delete restrict,
  title text not null check (char_length(title) between 2 and 120),
  client_id uuid references public.clients (id) on delete set null,
  client_name text not null check (char_length(client_name) between 2 and 80),
  client_company text check (public.text_len_ok(client_company, 1, 80)),
  client_email text check (public.text_len_ok(client_email, 3, 120)),
  client_document text check (client_document is null or client_document ~ '^(\d{11}|\d{14})$'),
  client_avatar_url text check (public.text_len_ok(client_avatar_url, 1, 500)),
  owner_id uuid references auth.users (id) on delete set null,
  issued_on date not null,
  -- Gravados de propósito: a nota é o retrato da venda no dia, e o título a receber nasce destes números.
  subtotal bigint not null check (subtotal between 0 and 999999999999),
  discount bigint not null default 0 check (discount >= 0),
  total bigint not null check (total > 0),
  installments smallint not null default 1 check (installments between 1 and 48),
  payment_method public.payment_method not null default 'pix',
  first_due_date date not null,
  notes text not null default '' check (char_length(notes) <= 2000),
  -- O que a conciliação fiscal devolve. Na NF-e manda a chave de 44 dígitos; na NFS-e, o número e o código.
  fiscal_number text check (fiscal_number is null or fiscal_number ~ '^\d{1,15}$'),
  fiscal_series text check (fiscal_series is null or fiscal_series ~ '^[0-9A-Za-z]{1,5}$'),
  access_key text check (access_key is null or access_key ~ '^\d{44}$'),
  verification_code text check (public.text_len_ok(verification_code, 1, 60)),
  protocol text check (public.text_len_ok(protocol, 1, 60)),
  provider text check (public.text_len_ok(provider, 1, 40)),
  provider_reference text check (public.text_len_ok(provider_reference, 1, 120)),
  pdf_url text check (public.text_len_ok(pdf_url, 1, 500)),
  xml_url text check (public.text_len_ok(xml_url, 1, 500)),
  authorized_at timestamptz,
  rejection_reason text check (public.text_len_ok(rejection_reason, 1, 500)),
  cancelled_at timestamptz,
  cancel_reason text check (public.text_len_ok(cancel_reason, 1, 300)),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, reference),
  constraint sales_invoices_totals check (total = subtotal - discount),
  constraint sales_invoices_authorized check (status <> 'authorized' or authorized_at is not null),
  constraint sales_invoices_cancelled check ((status = 'cancelled') = (cancelled_at is not null))
);

create table public.sales_invoice_lines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  invoice_id uuid not null references public.sales_invoices (id) on delete cascade,
  order_line_id uuid references public.sales_order_lines (id) on delete restrict,
  position smallint not null default 0 check (position >= 0),
  catalog_item_id uuid references public.catalog_items (id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 300),
  unit public.catalog_unit not null default 'unit',
  quantity numeric(12, 3) not null check (quantity > 0 and quantity <= 1000000),
  unit_price bigint not null check (unit_price between 0 and 999999999999),
  track_stock boolean not null default false,
  -- Só a nota avulsa mexe no estoque: a que vem do pedido já teve (ou terá) a entrega para isso.
  moved_stock boolean not null default false,
  credited_quantity numeric(12, 3) not null default 0,
  constraint sales_invoice_lines_credited check (credited_quantity between 0 and quantity),
  constraint sales_invoice_lines_whole_stock check (not track_stock or quantity = trunc(quantity))
);

create table public.sales_credit_notes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  reference text not null default '',
  invoice_id uuid not null references public.sales_invoices (id) on delete restrict,
  client_id uuid references public.clients (id) on delete set null,
  client_name text not null check (char_length(client_name) between 2 and 80),
  issued_on date not null,
  amount bigint not null check (amount > 0 and amount <= 999999999999),
  return_stock boolean not null default false,
  reason text not null check (char_length(reason) between 2 and 300),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, reference)
);

create table public.sales_credit_note_lines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  credit_note_id uuid not null references public.sales_credit_notes (id) on delete cascade,
  invoice_line_id uuid not null references public.sales_invoice_lines (id) on delete restrict,
  quantity numeric(12, 3) not null check (quantity > 0 and quantity <= 1000000),
  unique (credit_note_id, invoice_line_id)
);

-- O recebimento do B1: o dinheiro que entrou de um cliente, numa conta, por um meio.
create table public.finance_receipts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  reference text not null default '',
  client_id uuid references public.clients (id) on delete set null,
  client_name text not null check (char_length(client_name) between 2 and 80),
  client_company text check (public.text_len_ok(client_company, 1, 80)),
  client_avatar_url text check (public.text_len_ok(client_avatar_url, 1, 500)),
  received_on date not null,
  account_id uuid not null references public.finance_accounts (id) on delete restrict,
  method public.payment_method not null,
  -- O que entrou na conta.
  amount bigint not null check (amount between 0 and 999999999999),
  -- O crédito do cliente que pagou parte das parcelas, sem dinheiro novo.
  credit_used bigint not null default 0 check (credit_used between 0 and 999999999999),
  -- O que sobrou depois das parcelas e ficou de crédito para o cliente.
  advance bigint not null default 0 check (advance between 0 and 999999999999),
  note text not null default '' check (char_length(note) <= 300),
  transaction_id uuid references public.transactions (id) on delete set null,
  cancelled_at timestamptz,
  cancel_reason text check (public.text_len_ok(cancel_reason, 1, 300)),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, reference),
  constraint finance_receipts_something check (amount + credit_used > 0)
);

-- A baixa de uma parcela, por um recebimento ou por uma devolução. O que a parcela já recebeu é a soma destas,
-- mais a baixa direta que a tela de cobrança já fazia.
create table public.installment_settlements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  installment_id uuid not null references public.charge_installments (id) on delete restrict,
  receipt_id uuid references public.finance_receipts (id) on delete cascade,
  credit_note_id uuid references public.sales_credit_notes (id) on delete cascade,
  -- Quanto da parcela foi quitado, incluindo o desconto concedido.
  amount bigint not null check (amount > 0 and amount <= 999999999999),
  discount bigint not null default 0,
  interest bigint not null default 0 check (interest between 0 and 999999999999),
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  constraint installment_settlements_source check ((receipt_id is null) <> (credit_note_id is null)),
  constraint installment_settlements_discount check (discount between 0 and amount)
);

-- A conta corrente de crédito do cliente: positivo é crédito que nasceu (sobra de recebimento, devolução de nota
-- já paga), negativo é crédito usado num recebimento.
create table public.client_credits (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  amount bigint not null check (amount <> 0 and abs(amount) <= 999999999999),
  receipt_id uuid references public.finance_receipts (id) on delete cascade,
  credit_note_id uuid references public.sales_credit_notes (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 200),
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  catalog_item_id uuid not null references public.catalog_items (id) on delete cascade,
  kind public.stock_movement_kind not null,
  quantity integer not null check (quantity <> 0),
  delivery_id uuid references public.sales_deliveries (id) on delete set null,
  invoice_id uuid references public.sales_invoices (id) on delete set null,
  credit_note_id uuid references public.sales_credit_notes (id) on delete set null,
  note text not null default '' check (char_length(note) <= 300),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.charges
  add column sales_invoice_id uuid references public.sales_invoices (id) on delete set null;

-- Quanto a parcela já recebeu. A parcela só fica paga quando recebe tudo; antes disso o que falta é o que se cobra.
alter table public.charge_installments
  add column received bigint not null default 0;

update public.charge_installments set received = amount where paid_at is not null;

-- A soma das parcelas é conferida por um gatilho adiado, e o Postgres não altera a tabela com conferência pendente:
-- roda a conferência agora, e o resto da migração segue com a fila vazia.
set constraints all immediate;

alter table public.charge_installments
  add constraint charge_installments_received check (received between 0 and amount),
  add constraint charge_installments_paid_when_received check ((paid_at is not null) = (received = amount));

alter table public.transactions
  add column receipt_id uuid references public.finance_receipts (id) on delete set null;

-- 2. Índices --------------------------------------------------------------------------------------------------

create index sales_orders_organization_issued_idx on public.sales_orders (organization_id, issued_on desc, created_at desc);
create index sales_orders_client_idx on public.sales_orders (client_id);
create unique index sales_orders_quote_idx on public.sales_orders (quote_id) where quote_id is not null and cancelled_at is null;
create index sales_orders_search_idx on public.sales_orders using gin (
  (coalesce(reference, '') || ' ' || coalesce(title, '') || ' ' || coalesce(client_name, '') || ' ' || coalesce(client_company, '')) extensions.gin_trgm_ops
);
create index sales_order_lines_order_idx on public.sales_order_lines (order_id, position);
create index sales_order_lines_item_idx on public.sales_order_lines (catalog_item_id) where track_stock;

create index sales_deliveries_order_idx on public.sales_deliveries (order_id, delivered_on desc);
create index sales_deliveries_organization_idx on public.sales_deliveries (organization_id, delivered_on desc);
create index sales_delivery_lines_delivery_idx on public.sales_delivery_lines (delivery_id);
create index sales_delivery_lines_order_line_idx on public.sales_delivery_lines (order_line_id);

create index sales_invoices_organization_issued_idx on public.sales_invoices (organization_id, issued_on desc, created_at desc);
create index sales_invoices_order_idx on public.sales_invoices (order_id);
create index sales_invoices_client_idx on public.sales_invoices (client_id);
create unique index sales_invoices_fiscal_number_idx on public.sales_invoices (organization_id, kind, coalesce(fiscal_series, ''), fiscal_number)
  where fiscal_number is not null and status <> 'cancelled';
create unique index sales_invoices_access_key_idx on public.sales_invoices (access_key) where access_key is not null;
create index sales_invoices_search_idx on public.sales_invoices using gin (
  (coalesce(reference, '') || ' ' || coalesce(title, '') || ' ' || coalesce(client_name, '') || ' ' || coalesce(client_company, '') || ' ' || coalesce(fiscal_number, '')) extensions.gin_trgm_ops
);
create index sales_invoice_lines_invoice_idx on public.sales_invoice_lines (invoice_id, position);
create index sales_invoice_lines_order_line_idx on public.sales_invoice_lines (order_line_id);

create index sales_credit_notes_invoice_idx on public.sales_credit_notes (invoice_id);
create index sales_credit_notes_organization_idx on public.sales_credit_notes (organization_id, issued_on desc);
create index sales_credit_note_lines_note_idx on public.sales_credit_note_lines (credit_note_id);

create index finance_receipts_organization_idx on public.finance_receipts (organization_id, received_on desc, created_at desc);
create index finance_receipts_client_idx on public.finance_receipts (client_id, received_on desc);
create index installment_settlements_installment_idx on public.installment_settlements (installment_id) where cancelled_at is null;
create index installment_settlements_receipt_idx on public.installment_settlements (receipt_id);
create index installment_settlements_credit_note_idx on public.installment_settlements (credit_note_id);
create index client_credits_client_idx on public.client_credits (client_id) where cancelled_at is null;
create index client_credits_receipt_idx on public.client_credits (receipt_id);
create index stock_movements_item_idx on public.stock_movements (catalog_item_id, created_at desc);
create index stock_movements_organization_idx on public.stock_movements (organization_id, created_at desc);

create unique index charges_sales_invoice_idx on public.charges (sales_invoice_id) where sales_invoice_id is not null;
create index transactions_receipt_idx on public.transactions (receipt_id);
-- A conta corrente do cliente lê as parcelas em aberto por cobrança; o índice de vencimento já cobre a agenda.
create index charges_client_open_idx on public.charges (client_id) where cancelled_at is null and direction = 'incoming';

-- 3. RLS: leitura para quem é da equipe; escrita só pelas funções ------------------------------------------------

alter table public.sales_orders enable row level security;
alter table public.sales_order_lines enable row level security;
alter table public.sales_deliveries enable row level security;
alter table public.sales_delivery_lines enable row level security;
alter table public.sales_invoices enable row level security;
alter table public.sales_invoice_lines enable row level security;
alter table public.sales_credit_notes enable row level security;
alter table public.sales_credit_note_lines enable row level security;
alter table public.finance_receipts enable row level security;
alter table public.installment_settlements enable row level security;
alter table public.client_credits enable row level security;
alter table public.stock_movements enable row level security;

create policy sales_orders_select on public.sales_orders for select to authenticated using (public.is_member(organization_id));
create policy sales_order_lines_select on public.sales_order_lines for select to authenticated using (public.is_member(organization_id));
create policy sales_deliveries_select on public.sales_deliveries for select to authenticated using (public.is_member(organization_id));
create policy sales_delivery_lines_select on public.sales_delivery_lines for select to authenticated using (public.is_member(organization_id));
create policy sales_invoices_select on public.sales_invoices for select to authenticated using (public.is_member(organization_id));
create policy sales_invoice_lines_select on public.sales_invoice_lines for select to authenticated using (public.is_member(organization_id));
create policy sales_credit_notes_select on public.sales_credit_notes for select to authenticated using (public.is_member(organization_id));
create policy sales_credit_note_lines_select on public.sales_credit_note_lines for select to authenticated using (public.is_member(organization_id));
create policy finance_receipts_select on public.finance_receipts for select to authenticated using (public.is_member(organization_id));
create policy installment_settlements_select on public.installment_settlements for select to authenticated using (public.is_member(organization_id));
create policy client_credits_select on public.client_credits for select to authenticated using (public.is_member(organization_id));
create policy stock_movements_select on public.stock_movements for select to authenticated using (public.is_member(organization_id));

-- 4. Leituras derivadas ------------------------------------------------------------------------------------------

-- Em estoque, comprometido e disponível, como a janela de estoque do B1. O comprometido é o que os pedidos abertos
-- ainda vão entregar: pedido cancelado ou fechado solta a reserva.
create view public.catalog_stock_levels
with (security_invoker = true) as
  select
    i.id as catalog_item_id,
    i.organization_id,
    coalesce(i.stock_quantity, 0) as on_hand,
    coalesce(sum(l.quantity - l.delivered_quantity) filter (where o.cancelled_at is null and o.closed_at is null), 0)::numeric(14, 3) as committed,
    i.stock_minimum
  from public.catalog_items i
  left join public.sales_order_lines l on l.catalog_item_id = i.id and l.track_stock
  left join public.sales_orders o on o.id = l.order_id
  where i.track_stock
  group by i.id;

create view public.client_credit_balances
with (security_invoker = true) as
  select client_id, organization_id, sum(amount)::bigint as balance
  from public.client_credits
  where cancelled_at is null
  group by client_id, organization_id;

-- A conta corrente do cliente: quanto deve, quanto está vencido, quanto tem de crédito e quanto ainda vai ser
-- faturado dos pedidos abertos. É o que o limite de crédito confere.
create view public.client_balances
with (security_invoker = true) as
  select
    c.id as client_id,
    c.organization_id,
    c.name,
    c.company,
    coalesce(c.company_logo_url, c.avatar_url) as avatar_url,
    c.credit_limit,
    coalesce(open_items.receivable, 0)::bigint as receivable,
    coalesce(open_items.overdue, 0)::bigint as overdue,
    coalesce(credit.balance, 0)::bigint as credit,
    coalesce(orders.to_invoice, 0)::bigint as to_invoice
  from public.clients c
  left join lateral (
    select
      sum(i.amount - i.received) as receivable,
      sum(i.amount - i.received) filter (where i.due_date < (now() at time zone 'America/Sao_Paulo')::date) as overdue
    from public.charges ch
    join public.charge_installments i on i.charge_id = ch.id
    where ch.client_id = c.id and ch.direction = 'incoming' and ch.cancelled_at is null and i.paid_at is null
  ) open_items on true
  left join lateral (
    select sum(cc.amount) as balance from public.client_credits cc where cc.client_id = c.id and cc.cancelled_at is null
  ) credit on true
  left join lateral (
    select sum(round((l.quantity - l.invoiced_quantity) * l.unit_price)) as to_invoice
    from public.sales_orders o
    join public.sales_order_lines l on l.order_id = o.id
    where o.client_id = c.id and o.cancelled_at is null and o.closed_at is null
  ) orders on true;

-- 5. Funções ---------------------------------------------------------------------------------------------------

create or replace function public.sales_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;

create or replace function public.sales_money(p_cents bigint)
returns text
language sql
immutable
set search_path = ''
as $$
  -- O valor como a pessoa lê ("1.234,56"), sem depender do idioma do servidor do banco.
  select translate(to_char(p_cents / 100.0, 'FM999,999,999,990.00'), ',.', '.,');
$$;

-- O movimento é a verdade do estoque; o saldo do item é a soma deles, mantida aqui na mesma transação para a lista
-- do catálogo não precisar somar o histórico a cada leitura.
create or replace function public.apply_stock_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('app.stock_sync', true), '') = 'on' then
    return new;
  end if;

  perform set_config('app.stock_sync', 'on', true);
  update public.catalog_items
    set stock_quantity = coalesce(stock_quantity, 0) + new.quantity
    where id = new.catalog_item_id;
  perform set_config('app.stock_sync', '', true);
  return new;
end;
$$;

-- Quem mexe no número pelo catálogo (o formulário do item) gera um ajuste com a diferença, e quem liga o controle
-- gera a abertura: o histórico do item conta sempre a mesma soma que o saldo.
create or replace function public.log_catalog_stock_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old integer := case when tg_op = 'UPDATE' and old.track_stock then coalesce(old.stock_quantity, 0) else 0 end;
  v_new integer := case when new.track_stock then coalesce(new.stock_quantity, 0) else 0 end;
begin
  if coalesce(current_setting('app.stock_sync', true), '') = 'on' then
    return null;
  end if;
  if v_new = v_old then
    return null;
  end if;

  perform set_config('app.stock_sync', 'on', true);
  insert into public.stock_movements (organization_id, catalog_item_id, kind, quantity, note, created_by)
  values (
    new.organization_id, new.id,
    case when tg_op = 'INSERT' or not coalesce(old.track_stock, false) then 'opening'::public.stock_movement_kind
      else 'adjustment'::public.stock_movement_kind end,
    v_new - v_old,
    case when tg_op = 'INSERT' or not coalesce(old.track_stock, false) then 'Saldo inicial' else 'Ajuste pelo catálogo' end,
    auth.uid()
  );
  perform set_config('app.stock_sync', '', true);
  return null;
end;
$$;

-- Tira ou põe estoque de um item, conferindo o saldo com o item travado. Usada pelas entregas, notas e devoluções.
create or replace function public.move_stock(
  p_organization_id uuid,
  p_item_id uuid,
  p_quantity integer,
  p_kind public.stock_movement_kind,
  p_delivery_id uuid default null,
  p_invoice_id uuid default null,
  p_credit_note_id uuid default null,
  p_note text default ''
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.catalog_items%rowtype;
begin
  select * into v_item from public.catalog_items
    where id = p_item_id and organization_id = p_organization_id for update;
  if not found then raise exception 'Um item do documento não está mais no catálogo'; end if;
  if not v_item.track_stock then return; end if;

  if coalesce(v_item.stock_quantity, 0) + p_quantity < 0 then
    raise exception 'Estoque insuficiente de %: há %, e o documento pede %', v_item.name, coalesce(v_item.stock_quantity, 0), -p_quantity;
  end if;

  insert into public.stock_movements (organization_id, catalog_item_id, kind, quantity, delivery_id, invoice_id, credit_note_id, note, created_by)
  values (p_organization_id, p_item_id, p_kind, p_quantity, p_delivery_id, p_invoice_id, p_credit_note_id, coalesce(p_note, ''), auth.uid());
end;
$$;

-- O cliente do documento, conferido contra a equipe e o lado: fornecedor não compra.
create or replace function public.sales_client(p_organization_id uuid, p_client_id uuid)
returns public.clients
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_client public.clients%rowtype;
begin
  select * into v_client from public.clients where id = p_client_id and organization_id = p_organization_id;
  if not found then raise exception 'Esse cliente não está mais na base'; end if;
  if v_client.kind = 'supplier' then raise exception 'Escolha um contato cadastrado como cliente'; end if;
  return v_client;
end;
$$;

-- O limite de crédito do B1: o que o cliente deve, mais o que ainda vai ser faturado dos pedidos abertos, mais este
-- valor novo, menos o crédito dele, não pode passar do limite. Sem limite, não há conferência.
create or replace function public.assert_credit_limit(p_client_id uuid, p_extra bigint, p_ignore_order uuid default null)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit bigint;
  v_receivable bigint;
  v_to_invoice bigint;
  v_credit bigint;
  v_exposure bigint;
begin
  select credit_limit into v_limit from public.clients where id = p_client_id;
  if v_limit is null then return; end if;

  select coalesce(sum(i.amount - i.received), 0) into v_receivable
  from public.charges ch join public.charge_installments i on i.charge_id = ch.id
  where ch.client_id = p_client_id and ch.direction = 'incoming' and ch.cancelled_at is null and i.paid_at is null;

  select coalesce(sum(round((l.quantity - l.invoiced_quantity) * l.unit_price)), 0) into v_to_invoice
  from public.sales_orders o join public.sales_order_lines l on l.order_id = o.id
  where o.client_id = p_client_id and o.cancelled_at is null and o.closed_at is null
    and o.id is distinct from p_ignore_order;

  select coalesce(sum(amount), 0) into v_credit from public.client_credits where client_id = p_client_id and cancelled_at is null;

  v_exposure := v_receivable + v_to_invoice + p_extra - v_credit;
  if v_exposure > v_limit then
    raise exception 'Passa do limite de crédito do cliente: o limite é R$ %, e com esta venda ele ficaria devendo R$ %',
      public.sales_money(v_limit), public.sales_money(v_exposure);
  end if;
end;
$$;

-- Cria ou edita um pedido. Editar só vale enquanto nada dele foi entregue nem faturado: depois disso ele é a base
-- de outros documentos, e mudar a linha mentiria sobre o que eles copiaram.
create or replace function public.save_sales_order(p_organization_id uuid, p_payload jsonb, p_order_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client public.clients%rowtype;
  v_order public.sales_orders%rowtype;
  v_id uuid := coalesce(p_order_id, gen_random_uuid());
  v_line jsonb;
  v_item public.catalog_items%rowtype;
  v_position smallint := 0;
  v_subtotal bigint := 0;
  v_discount bigint := coalesce((p_payload ->> 'discount')::bigint, 0);
  v_quote_id uuid := nullif(p_payload ->> 'quoteId', '')::uuid;
begin
  if not public.can_write(p_organization_id) then raise exception 'Sem permissão para alterar as vendas'; end if;
  if jsonb_array_length(coalesce(p_payload -> 'lines', '[]'::jsonb)) = 0 then raise exception 'O pedido precisa de ao menos um item'; end if;

  v_client := public.sales_client(p_organization_id, (p_payload ->> 'clientId')::uuid);

  if p_order_id is not null then
    select * into v_order from public.sales_orders where id = p_order_id and organization_id = p_organization_id for update;
    if not found then raise exception 'Esse pedido não existe mais'; end if;
    if v_order.cancelled_at is not null or v_order.closed_at is not null then raise exception 'Esse pedido já foi encerrado'; end if;
    if exists (select 1 from public.sales_order_lines where order_id = p_order_id and (delivered_quantity > 0 or invoiced_quantity > 0)) then
      raise exception 'O pedido já tem entrega ou nota: para mudar os itens, cancele-as antes';
    end if;
    v_quote_id := v_order.quote_id;
    delete from public.sales_order_lines where order_id = p_order_id;
    update public.sales_orders set
      title = p_payload ->> 'title',
      client_id = v_client.id, client_name = v_client.name, client_company = v_client.company,
      client_email = v_client.email, client_document = v_client.document, client_avatar_url = coalesce(v_client.company_logo_url, v_client.avatar_url),
      delivery_date = nullif(p_payload ->> 'deliveryDate', '')::date,
      installments = coalesce((p_payload ->> 'installments')::smallint, 1),
      payment_method = coalesce((p_payload ->> 'paymentMethod')::public.payment_method, 'pix'),
      notes = coalesce(p_payload ->> 'notes', ''),
      discount = 0
    where id = p_order_id;
  else
    insert into public.sales_orders (
      id, organization_id, title, client_id, client_name, client_company, client_email, client_document, client_avatar_url,
      owner_id, quote_id, issued_on, delivery_date, installments, payment_method, notes, created_by
    ) values (
      v_id, p_organization_id, p_payload ->> 'title', v_client.id, v_client.name, v_client.company, v_client.email,
      v_client.document, coalesce(v_client.company_logo_url, v_client.avatar_url), auth.uid(), v_quote_id,
      coalesce(nullif(p_payload ->> 'issuedOn', '')::date, public.sales_today()),
      nullif(p_payload ->> 'deliveryDate', '')::date,
      coalesce((p_payload ->> 'installments')::smallint, 1),
      coalesce((p_payload ->> 'paymentMethod')::public.payment_method, 'pix'),
      coalesce(p_payload ->> 'notes', ''), auth.uid()
    );
  end if;

  for v_line in select * from jsonb_array_elements(p_payload -> 'lines') loop
    v_item := null;
    if nullif(v_line ->> 'catalogItemId', '') is not null then
      select * into v_item from public.catalog_items
        where id = (v_line ->> 'catalogItemId')::uuid and organization_id = p_organization_id;
      if not found then raise exception 'Um item do pedido não está mais no catálogo'; end if;
    end if;

    if coalesce(v_item.track_stock, false) and (v_line ->> 'quantity')::numeric <> trunc((v_line ->> 'quantity')::numeric) then
      raise exception 'A quantidade de % precisa ser inteira, porque o item tem estoque', v_item.name;
    end if;

    insert into public.sales_order_lines (
      organization_id, order_id, position, catalog_item_id, name, description, unit, quantity, unit_price, track_stock
    ) values (
      p_organization_id, v_id, v_position, v_item.id,
      coalesce(nullif(v_line ->> 'name', ''), v_item.name),
      coalesce(v_line ->> 'description', ''),
      coalesce((v_line ->> 'unit')::public.catalog_unit, v_item.unit, 'unit'),
      (v_line ->> 'quantity')::numeric,
      (v_line ->> 'unitPrice')::bigint,
      coalesce(v_item.track_stock, false)
    );
    v_subtotal := v_subtotal + round((v_line ->> 'quantity')::numeric * (v_line ->> 'unitPrice')::bigint);
    v_position := v_position + 1;
  end loop;

  if v_discount > v_subtotal then raise exception 'O desconto passa do valor dos itens'; end if;
  if v_subtotal - v_discount <= 0 then raise exception 'O pedido precisa ter valor'; end if;
  update public.sales_orders set discount = v_discount where id = v_id;

  perform public.assert_credit_limit(v_client.id, v_subtotal - v_discount, v_id);
  return v_id;
end;
$$;

-- O "copiar para" do B1: o orçamento aprovado vira pedido com as mesmas linhas (a cortesia entra com preço zero, que
-- é o que ela custa ao cliente) e o mesmo desconto. Um orçamento já cobrado direto não vira pedido, senão a venda
-- seria cobrada duas vezes.
create or replace function public.create_sales_order_from_quote(p_organization_id uuid, p_quote_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quote public.quotes%rowtype;
  v_lines jsonb;
  v_subtotal bigint;
  v_discount bigint := 0;
begin
  if not public.can_write(p_organization_id) then raise exception 'Sem permissão para alterar as vendas'; end if;
  select * into v_quote from public.quotes where id = p_quote_id and organization_id = p_organization_id for update;
  if not found then raise exception 'Esse orçamento não existe mais'; end if;
  if v_quote.status <> 'approved' then raise exception 'Só orçamento aprovado vira pedido'; end if;
  if v_quote.client_id is null then raise exception 'Ligue o orçamento a um cliente da base antes de gerar o pedido'; end if;
  if exists (select 1 from public.charges where quote_id = p_quote_id and cancelled_at is null) then
    raise exception 'Esse orçamento já foi cobrado direto, sem pedido';
  end if;
  if exists (select 1 from public.sales_orders where quote_id = p_quote_id and cancelled_at is null) then
    raise exception 'Esse orçamento já tem pedido';
  end if;

  select
    coalesce(jsonb_agg(jsonb_build_object(
      'catalogItemId', l.catalog_item_id, 'name', l.name, 'description', l.description, 'unit', l.unit,
      'quantity', l.quantity, 'unitPrice', case when l.courtesy = 'no' then l.unit_price else 0 end
    ) order by l.position), '[]'::jsonb),
    coalesce(sum(case when l.courtesy = 'no' then round(l.quantity * l.unit_price) else 0 end), 0)
  into v_lines, v_subtotal
  from public.quote_lines l where l.quote_id = p_quote_id;

  if v_quote.discount_kind is not null and coalesce(v_quote.discount_value, 0) > 0 then
    v_discount := least(v_subtotal, case when v_quote.discount_kind = 'percent'
      then round(v_subtotal * v_quote.discount_value / 100.0) else v_quote.discount_value end);
  end if;

  return public.save_sales_order(p_organization_id, jsonb_build_object(
    'title', v_quote.title, 'clientId', v_quote.client_id, 'quoteId', v_quote.id, 'discount', v_discount,
    'installments', v_quote.installments, 'paymentMethod', coalesce(v_quote.payment_methods[1], 'pix'),
    'notes', v_quote.notes, 'lines', v_lines
  ));
end;
$$;

-- Os passos do pedido que não criam documento: começar e voltar a produção, fechar o que falta e cancelar.
create or replace function public.change_sales_order(p_organization_id uuid, p_order_id uuid, p_operation text, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.sales_orders%rowtype;
begin
  if not public.can_write(p_organization_id) then raise exception 'Sem permissão para alterar as vendas'; end if;
  select * into v_order from public.sales_orders where id = p_order_id and organization_id = p_organization_id for update;
  if not found then raise exception 'Esse pedido não existe mais'; end if;
  if v_order.cancelled_at is not null then raise exception 'Esse pedido foi cancelado'; end if;

  if p_operation = 'start' then
    if v_order.closed_at is not null then raise exception 'Esse pedido já foi fechado'; end if;
    update public.sales_orders set production_started_at = coalesce(production_started_at, now()) where id = p_order_id;
  elsif p_operation = 'pause' then
    update public.sales_orders set production_started_at = null where id = p_order_id;
  elsif p_operation = 'close' then
    if v_order.closed_at is not null then return; end if;
    update public.sales_orders set closed_at = now() where id = p_order_id;
  elsif p_operation = 'reopen' then
    update public.sales_orders set closed_at = null where id = p_order_id;
  elsif p_operation = 'cancel' then
    if exists (select 1 from public.sales_deliveries where order_id = p_order_id and cancelled_at is null)
      or exists (select 1 from public.sales_invoices where order_id = p_order_id and status <> 'cancelled') then
      raise exception 'O pedido tem entrega ou nota ativa: cancele-as antes, ou feche o pedido para soltar o que falta';
    end if;
    update public.sales_orders set cancelled_at = now(), cancel_reason = nullif(trim(coalesce(p_reason, '')), '') where id = p_order_id;
  else
    raise exception 'Operação inválida';
  end if;
end;
$$;

-- A entrega do B1: tira do estoque o que saiu e marca no pedido quanto de cada linha já foi entregue.
create or replace function public.create_sales_delivery(p_organization_id uuid, p_order_id uuid, p_delivered_on date, p_lines jsonb, p_note text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.sales_orders%rowtype;
  v_line public.sales_order_lines%rowtype;
  v_entry jsonb;
  v_quantity numeric;
  v_id uuid;
begin
  if not public.can_write(p_organization_id) then raise exception 'Sem permissão para alterar as vendas'; end if;
  select * into v_order from public.sales_orders where id = p_order_id and organization_id = p_organization_id for update;
  if not found then raise exception 'Esse pedido não existe mais'; end if;
  if v_order.cancelled_at is not null or v_order.closed_at is not null then raise exception 'Esse pedido já foi encerrado'; end if;
  if p_delivered_on > public.sales_today() then raise exception 'A entrega não pode ser no futuro'; end if;
  if jsonb_array_length(coalesce(p_lines, '[]'::jsonb)) = 0 then raise exception 'Escolha ao menos um item para entregar'; end if;

  insert into public.sales_deliveries (organization_id, order_id, delivered_on, note, created_by)
  values (p_organization_id, p_order_id, p_delivered_on, coalesce(p_note, ''), auth.uid())
  returning id into v_id;

  for v_entry in select * from jsonb_array_elements(p_lines) loop
    v_quantity := (v_entry ->> 'quantity')::numeric;
    if v_quantity is null or v_quantity <= 0 then continue; end if;
    select * into v_line from public.sales_order_lines
      where id = (v_entry ->> 'orderLineId')::uuid and order_id = p_order_id for update;
    if not found then raise exception 'Um item não é deste pedido'; end if;
    if v_quantity > v_line.quantity - v_line.delivered_quantity then
      raise exception 'Falta entregar só % de %', trim_scale(v_line.quantity - v_line.delivered_quantity), v_line.name;
    end if;
    if v_line.track_stock and v_quantity <> trunc(v_quantity) then
      raise exception 'A quantidade de % precisa ser inteira', v_line.name;
    end if;

    insert into public.sales_delivery_lines (organization_id, delivery_id, order_line_id, quantity)
    values (p_organization_id, v_id, v_line.id, v_quantity);
    update public.sales_order_lines set delivered_quantity = delivered_quantity + v_quantity where id = v_line.id;

    if v_line.track_stock and v_line.catalog_item_id is not null then
      perform public.move_stock(p_organization_id, v_line.catalog_item_id, -v_quantity::integer, 'delivery', v_id, null, null, 'Entrega do pedido ' || v_order.reference);
    end if;
  end loop;

  if not exists (select 1 from public.sales_delivery_lines where delivery_id = v_id) then
    raise exception 'Escolha ao menos um item para entregar';
  end if;
  return v_id;
end;
$$;

create or replace function public.cancel_sales_delivery(p_organization_id uuid, p_delivery_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_delivery public.sales_deliveries%rowtype;
  v_row record;
begin
  if not public.can_write(p_organization_id) then raise exception 'Sem permissão para alterar as vendas'; end if;
  select * into v_delivery from public.sales_deliveries where id = p_delivery_id and organization_id = p_organization_id for update;
  if not found then raise exception 'Essa entrega não existe mais'; end if;
  if v_delivery.cancelled_at is not null then return; end if;
  perform 1 from public.sales_orders where id = v_delivery.order_id for update;

  for v_row in
    select dl.quantity, l.id as line_id, l.track_stock, l.catalog_item_id
    from public.sales_delivery_lines dl join public.sales_order_lines l on l.id = dl.order_line_id
    where dl.delivery_id = p_delivery_id
  loop
    update public.sales_order_lines set delivered_quantity = delivered_quantity - v_row.quantity where id = v_row.line_id;
    if v_row.track_stock and v_row.catalog_item_id is not null then
      perform public.move_stock(p_organization_id, v_row.catalog_item_id, v_row.quantity::integer, 'delivery_reversal', p_delivery_id, null, null, 'Estorno da entrega ' || v_delivery.reference);
    end if;
  end loop;

  update public.sales_deliveries set cancelled_at = now() where id = p_delivery_id;
end;
$$;

-- A nota fiscal de saída. Do pedido, copia o que falta faturar de cada linha e reparte o desconto do pedido na
-- proporção (a nota que fecha o pedido leva o resto, para a soma bater no centavo). Avulsa, traz as próprias linhas
-- e tira do estoque na hora. Nos dois casos nasce o título a receber, com as parcelas, e a nota fica aguardando a
-- conciliação fiscal. O id e o resumo do link da cobrança vêm do servidor, que é quem tem o segredo do link.
create or replace function public.create_sales_invoice(p_organization_id uuid, p_payload jsonb, p_charge_id uuid, p_token_hash text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.sales_orders%rowtype;
  v_client public.clients%rowtype;
  v_line public.sales_order_lines%rowtype;
  v_item public.catalog_items%rowtype;
  v_entry jsonb;
  v_quantity numeric;
  v_id uuid := gen_random_uuid();
  v_position smallint := 0;
  v_subtotal bigint := 0;
  v_discount bigint := 0;
  v_total bigint;
  v_installments smallint := coalesce((p_payload ->> 'installments')::smallint, 1);
  v_method public.payment_method := coalesce((p_payload ->> 'paymentMethod')::public.payment_method, 'pix');
  v_first_due date := coalesce(nullif(p_payload ->> 'firstDueDate', '')::date, public.sales_today());
  v_issued date := coalesce(nullif(p_payload ->> 'issuedOn', '')::date, public.sales_today());
  v_order_gross bigint;
  v_already_discounted bigint;
  v_closes boolean;
  v_title text;
  v_reference text;
  v_base bigint;
  v_account uuid := nullif(p_payload ->> 'accountId', '')::uuid;
  v_category uuid := nullif(p_payload ->> 'categoryId', '')::uuid;
  v_category_kind public.finance_category_kind;
begin
  if not public.can_write(p_organization_id) then raise exception 'Sem permissão para alterar as vendas'; end if;
  if v_issued > public.sales_today() then raise exception 'A nota não pode ter emissão no futuro'; end if;
  if v_first_due < v_issued then raise exception 'O primeiro vencimento não pode ser antes da emissão'; end if;
  if jsonb_array_length(coalesce(p_payload -> 'lines', '[]'::jsonb)) = 0 then raise exception 'A nota precisa de ao menos um item'; end if;
  if v_category is not null then
    select kind into v_category_kind from public.finance_categories where id = v_category and organization_id = p_organization_id;
    if v_category_kind is distinct from 'income' then raise exception 'Essa categoria não é de entrada'; end if;
  end if;

  if nullif(p_payload ->> 'orderId', '') is not null then
    select * into v_order from public.sales_orders
      where id = (p_payload ->> 'orderId')::uuid and organization_id = p_organization_id for update;
    if not found then raise exception 'Esse pedido não existe mais'; end if;
    if v_order.cancelled_at is not null or v_order.closed_at is not null then raise exception 'Esse pedido já foi encerrado'; end if;
    if v_order.client_id is null then raise exception 'O cliente do pedido saiu da base'; end if;
    v_client := public.sales_client(p_organization_id, v_order.client_id);
    v_title := coalesce(nullif(p_payload ->> 'title', ''), v_order.title);
  else
    v_client := public.sales_client(p_organization_id, (p_payload ->> 'clientId')::uuid);
    v_title := p_payload ->> 'title';
  end if;

  insert into public.sales_invoices (
    id, organization_id, kind, order_id, title, client_id, client_name, client_company, client_email, client_document,
    client_avatar_url, owner_id, issued_on, subtotal, discount, total, installments, payment_method, first_due_date,
    notes, created_by
  ) values (
    v_id, p_organization_id, coalesce((p_payload ->> 'kind')::public.sales_invoice_kind, 'nfse'), v_order.id, v_title,
    v_client.id, v_client.name, v_client.company, v_client.email, v_client.document,
    coalesce(v_client.company_logo_url, v_client.avatar_url), auth.uid(), v_issued, 1, 0, 1, v_installments, v_method,
    v_first_due, coalesce(p_payload ->> 'notes', ''), auth.uid()
  ) returning reference into v_reference;

  -- A nota nasce com total provisório 1 (a checagem pede positivo) e o total de verdade entra no fim.
  for v_entry in select * from jsonb_array_elements(p_payload -> 'lines') loop
    v_quantity := (v_entry ->> 'quantity')::numeric;
    if v_quantity is null or v_quantity <= 0 then continue; end if;

    if v_order.id is not null then
      select * into v_line from public.sales_order_lines
        where id = (v_entry ->> 'orderLineId')::uuid and order_id = v_order.id for update;
      if not found then raise exception 'Um item não é deste pedido'; end if;
      if v_quantity > v_line.quantity - v_line.invoiced_quantity then
        raise exception 'Falta faturar só % de %', trim_scale(v_line.quantity - v_line.invoiced_quantity), v_line.name;
      end if;
      insert into public.sales_invoice_lines (
        organization_id, invoice_id, order_line_id, position, catalog_item_id, name, description, unit, quantity, unit_price, track_stock
      ) values (
        p_organization_id, v_id, v_line.id, v_position, v_line.catalog_item_id, v_line.name, v_line.description, v_line.unit,
        v_quantity, v_line.unit_price, v_line.track_stock
      );
      update public.sales_order_lines set invoiced_quantity = invoiced_quantity + v_quantity where id = v_line.id;
      v_subtotal := v_subtotal + round(v_quantity * v_line.unit_price);
    else
      v_item := null;
      if nullif(v_entry ->> 'catalogItemId', '') is not null then
        select * into v_item from public.catalog_items
          where id = (v_entry ->> 'catalogItemId')::uuid and organization_id = p_organization_id;
        if not found then raise exception 'Um item da nota não está mais no catálogo'; end if;
      end if;
      if coalesce(v_item.track_stock, false) and v_quantity <> trunc(v_quantity) then
        raise exception 'A quantidade de % precisa ser inteira, porque o item tem estoque', v_item.name;
      end if;
      insert into public.sales_invoice_lines (
        organization_id, invoice_id, position, catalog_item_id, name, description, unit, quantity, unit_price, track_stock, moved_stock
      ) values (
        p_organization_id, v_id, v_position, v_item.id, coalesce(nullif(v_entry ->> 'name', ''), v_item.name),
        coalesce(v_entry ->> 'description', ''), coalesce((v_entry ->> 'unit')::public.catalog_unit, v_item.unit, 'unit'),
        v_quantity, (v_entry ->> 'unitPrice')::bigint, coalesce(v_item.track_stock, false), coalesce(v_item.track_stock, false)
      );
      if coalesce(v_item.track_stock, false) then
        perform public.move_stock(p_organization_id, v_item.id, -v_quantity::integer, 'invoice', null, v_id, null, 'Nota ' || v_reference);
      end if;
      v_subtotal := v_subtotal + round(v_quantity * (v_entry ->> 'unitPrice')::bigint);
    end if;
    v_position := v_position + 1;
  end loop;

  if v_position = 0 then raise exception 'Escolha ao menos um item para faturar'; end if;

  if v_order.id is not null then
    if v_order.discount > 0 then
      select coalesce(sum(round(quantity * unit_price)), 0) into v_order_gross from public.sales_order_lines where order_id = v_order.id;
      select coalesce(sum(discount), 0) into v_already_discounted
        from public.sales_invoices where order_id = v_order.id and status <> 'cancelled' and id <> v_id;
      select not exists (select 1 from public.sales_order_lines where order_id = v_order.id and invoiced_quantity < quantity) into v_closes;
      v_discount := case when v_closes then v_order.discount - v_already_discounted
        else least(v_order.discount - v_already_discounted, round(v_order.discount * v_subtotal / nullif(v_order_gross, 0)::numeric)) end;
      v_discount := greatest(0, least(v_discount, v_subtotal));
    end if;
  else
    v_discount := least(coalesce((p_payload ->> 'discount')::bigint, 0), v_subtotal);
  end if;

  v_total := v_subtotal - v_discount;
  if v_total <= 0 then raise exception 'A nota precisa ter valor'; end if;
  update public.sales_invoices set subtotal = v_subtotal, discount = v_discount, total = v_total where id = v_id;

  insert into public.charges (
    id, organization_id, title, description, direction, client_id, client_name, client_company, client_email,
    client_avatar_url, owner_id, amount, method, notes, token_hash, category_id, account_id, sales_invoice_id
  ) values (
    p_charge_id, p_organization_id, v_title, 'Nota ' || v_reference, 'incoming', v_client.id, v_client.name,
    v_client.company, v_client.email, coalesce(v_client.company_logo_url, v_client.avatar_url), auth.uid(), v_total,
    v_method, '', p_token_hash, v_category, v_account, v_id
  );

  v_base := v_total / v_installments;
  insert into public.charge_installments (organization_id, charge_id, number, amount, due_date)
  select p_organization_id, p_charge_id, n,
    v_base + case when n = v_installments then v_total - v_base * v_installments else 0 end,
    (v_first_due + make_interval(months => n - 1))::date
  from generate_series(1, v_installments) as n;

  insert into public.charge_events (organization_id, charge_id, kind, detail)
  values (p_organization_id, p_charge_id, 'created', 'Nota ' || v_reference);

  return v_id;
end;
$$;

-- A conciliação fiscal: o que a prefeitura ou a Sefaz devolveu entra na nota, e ela passa a autorizada. Serve tanto
-- para quem digita (emitiu no portal) quanto para o provedor de emissão, que chama pelo mesmo caminho.
create or replace function public.reconcile_sales_invoice(p_organization_id uuid, p_invoice_id uuid, p_payload jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice public.sales_invoices%rowtype;
  v_key text := nullif(regexp_replace(coalesce(p_payload ->> 'accessKey', ''), '\D', '', 'g'), '');
  v_number text := nullif(regexp_replace(coalesce(p_payload ->> 'fiscalNumber', ''), '\D', '', 'g'), '');
begin
  if not public.can_write(p_organization_id) then raise exception 'Sem permissão para alterar as vendas'; end if;
  select * into v_invoice from public.sales_invoices where id = p_invoice_id and organization_id = p_organization_id for update;
  if not found then raise exception 'Essa nota não existe mais'; end if;
  if v_invoice.status not in ('awaiting', 'rejected') then raise exception 'Só nota aguardando ou rejeitada é conciliada'; end if;
  if v_invoice.kind = 'nfe' and v_key is null then raise exception 'A NF-e precisa da chave de acesso de 44 dígitos'; end if;
  if v_number is null then raise exception 'Informe o número da nota'; end if;

  update public.sales_invoices set
    status = 'authorized',
    fiscal_number = v_number,
    fiscal_series = nullif(p_payload ->> 'fiscalSeries', ''),
    access_key = v_key,
    verification_code = nullif(p_payload ->> 'verificationCode', ''),
    protocol = nullif(p_payload ->> 'protocol', ''),
    provider = nullif(p_payload ->> 'provider', ''),
    provider_reference = nullif(p_payload ->> 'providerReference', ''),
    pdf_url = nullif(p_payload ->> 'pdfUrl', ''),
    xml_url = nullif(p_payload ->> 'xmlUrl', ''),
    authorized_at = coalesce(nullif(p_payload ->> 'authorizedAt', '')::timestamptz, now()),
    rejection_reason = null
  where id = p_invoice_id;
exception
  when unique_violation then raise exception 'Já existe outra nota com esse número ou essa chave';
end;
$$;

create or replace function public.reject_sales_invoice(p_organization_id uuid, p_invoice_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_write(p_organization_id) then raise exception 'Sem permissão para alterar as vendas'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 2 then raise exception 'Diga o motivo da rejeição'; end if;
  update public.sales_invoices set status = 'rejected', rejection_reason = left(trim(p_reason), 500)
    where id = p_invoice_id and organization_id = p_organization_id and status = 'awaiting';
  if not found then raise exception 'Só nota aguardando conciliação pode ser rejeitada'; end if;
end;
$$;

-- Cancelar a nota desfaz a venda que ela registrou: o título a receber sai, o pedido volta a ter o que faturar e o
-- estoque da nota avulsa volta. Com recebimento ou devolução em cima, antes se estorna o recebimento.
create or replace function public.cancel_sales_invoice(p_organization_id uuid, p_invoice_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice public.sales_invoices%rowtype;
  v_charge public.charges%rowtype;
  v_row record;
begin
  if not public.can_write(p_organization_id) then raise exception 'Sem permissão para alterar as vendas'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 2 then raise exception 'Diga o motivo do cancelamento'; end if;
  select * into v_invoice from public.sales_invoices where id = p_invoice_id and organization_id = p_organization_id for update;
  if not found then raise exception 'Essa nota não existe mais'; end if;
  if v_invoice.status = 'cancelled' then return; end if;
  if exists (select 1 from public.sales_credit_notes where invoice_id = p_invoice_id) then
    raise exception 'A nota tem devolução e não pode ser cancelada';
  end if;

  select * into v_charge from public.charges where sales_invoice_id = p_invoice_id for update;
  if found then
    if exists (select 1 from public.charge_installments where charge_id = v_charge.id and received > 0) then
      raise exception 'A nota já tem recebimento: estorne o recebimento antes de cancelar';
    end if;
    update public.charges set cancelled_at = now() where id = v_charge.id;
    insert into public.charge_events (organization_id, charge_id, kind, detail)
    values (p_organization_id, v_charge.id, 'cancelled', 'Nota ' || v_invoice.reference || ' cancelada');
  end if;

  if v_invoice.order_id is not null then
    perform 1 from public.sales_orders where id = v_invoice.order_id for update;
  end if;

  for v_row in select * from public.sales_invoice_lines where invoice_id = p_invoice_id loop
    if v_row.order_line_id is not null then
      update public.sales_order_lines set invoiced_quantity = invoiced_quantity - v_row.quantity where id = v_row.order_line_id;
    end if;
    if v_row.moved_stock and v_row.catalog_item_id is not null then
      perform public.move_stock(p_organization_id, v_row.catalog_item_id, v_row.quantity::integer, 'invoice_reversal', null, p_invoice_id, null, 'Cancelamento da nota ' || v_invoice.reference);
    end if;
  end loop;

  update public.sales_invoices set status = 'cancelled', cancelled_at = now(), cancel_reason = left(trim(p_reason), 300)
    where id = p_invoice_id;
end;
$$;

-- Baixa uma parte de uma parcela e, quando ela recebe tudo, marca como paga. Comum ao recebimento e à devolução.
create or replace function public.settle_installment(
  p_organization_id uuid,
  p_installment_id uuid,
  p_amount bigint,
  p_discount bigint,
  p_interest bigint,
  p_receipt_id uuid,
  p_credit_note_id uuid,
  p_paid_on date,
  p_method public.payment_method,
  p_transaction_id uuid,
  p_label text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_installment public.charge_installments%rowtype;
begin
  select * into v_installment from public.charge_installments
    where id = p_installment_id and organization_id = p_organization_id for update;
  if not found then raise exception 'Uma das parcelas não existe mais'; end if;
  if p_amount > v_installment.amount - v_installment.received then
    raise exception 'A parcela % tem só R$ % em aberto', v_installment.number, public.sales_money((v_installment.amount - v_installment.received));
  end if;

  insert into public.installment_settlements (organization_id, installment_id, receipt_id, credit_note_id, amount, discount, interest)
  values (p_organization_id, p_installment_id, p_receipt_id, p_credit_note_id, p_amount, p_discount, p_interest);

  update public.charge_installments set
    received = received + p_amount,
    reported = false,
    paid_at = case when received + p_amount = amount then (p_paid_on + time '12:00') at time zone 'UTC' else null end,
    paid_method = case when received + p_amount = amount then p_method else null end,
    transaction_id = case when received + p_amount = amount then p_transaction_id else null end
  where id = p_installment_id;

  insert into public.charge_events (organization_id, charge_id, kind, detail)
  values (p_organization_id, v_installment.charge_id, 'paid', left('Parcela ' || v_installment.number || ', ' || p_label, 300));
end;
$$;

-- O recebimento por cliente. O que entrou (mais o crédito usado) paga as parcelas escolhidas: em cada uma, quanto
-- quitou, o desconto dado e os juros cobrados. A sobra vira crédito do cliente. O dinheiro vira uma movimentação na
-- conta escolhida, e é ela que o caixa e o extrato contam.
create or replace function public.create_finance_receipt(p_organization_id uuid, p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client public.clients%rowtype;
  v_account public.finance_accounts%rowtype;
  v_id uuid := gen_random_uuid();
  v_reference text;
  v_received_on date := coalesce(nullif(p_payload ->> 'receivedOn', '')::date, public.sales_today());
  v_method public.payment_method := coalesce((p_payload ->> 'method')::public.payment_method, 'pix');
  v_amount bigint := coalesce((p_payload ->> 'amount')::bigint, 0);
  v_credit_used bigint := coalesce((p_payload ->> 'creditUsed')::bigint, 0);
  v_credit_balance bigint;
  v_entry jsonb;
  v_settled bigint;
  v_discount bigint;
  v_interest bigint;
  v_cash_needed bigint := 0;
  v_advance bigint;
  v_transaction_id uuid;
  v_installment record;
  v_charges uuid[] := '{}';
begin
  if not public.can_write(p_organization_id) then raise exception 'Sem permissão para alterar o financeiro'; end if;
  if v_received_on > public.sales_today() then raise exception 'O recebimento não pode ser no futuro'; end if;
  if v_amount < 0 or v_credit_used < 0 then raise exception 'Valor inválido'; end if;
  if v_amount + v_credit_used = 0 then raise exception 'Informe quanto o cliente pagou'; end if;

  v_client := public.sales_client(p_organization_id, (p_payload ->> 'clientId')::uuid);
  perform 1 from public.clients where id = v_client.id for update;

  select * into v_account from public.finance_accounts
    where organization_id = p_organization_id
      and id = coalesce(nullif(p_payload ->> 'accountId', '')::uuid,
        (select id from public.finance_accounts where organization_id = p_organization_id and is_default));
  if not found then raise exception 'Escolha a conta onde o dinheiro entrou'; end if;
  if not v_account.active then raise exception 'Essa conta está inativa'; end if;

  if v_credit_used > 0 then
    select coalesce(sum(amount), 0) into v_credit_balance from public.client_credits where client_id = v_client.id and cancelled_at is null;
    if v_credit_used > v_credit_balance then
      raise exception 'O cliente tem só R$ % de crédito', public.sales_money(v_credit_balance);
    end if;
  end if;

  -- Confere tudo antes de gravar: as parcelas são deste cliente e o dinheiro cobre o que vai ser baixado.
  for v_entry in select * from jsonb_array_elements(coalesce(p_payload -> 'allocations', '[]'::jsonb)) loop
    v_settled := coalesce((v_entry ->> 'amount')::bigint, 0);
    v_discount := coalesce((v_entry ->> 'discount')::bigint, 0);
    v_interest := coalesce((v_entry ->> 'interest')::bigint, 0);
    if v_settled <= 0 then continue; end if;
    if v_discount < 0 or v_discount > v_settled or v_interest < 0 then raise exception 'Desconto ou juros inválido'; end if;

    select i.*, ch.client_id, ch.direction, ch.cancelled_at as charge_cancelled_at into v_installment
    from public.charge_installments i join public.charges ch on ch.id = i.charge_id
    where i.id = (v_entry ->> 'installmentId')::uuid and i.organization_id = p_organization_id;
    if not found then raise exception 'Uma das parcelas não existe mais'; end if;
    if v_installment.client_id is distinct from v_client.id or v_installment.direction <> 'incoming' then
      raise exception 'Uma das parcelas não é deste cliente';
    end if;
    if v_installment.charge_cancelled_at is not null then raise exception 'Uma das parcelas é de cobrança cancelada'; end if;

    v_cash_needed := v_cash_needed + v_settled - v_discount + v_interest;
  end loop;

  v_advance := v_amount + v_credit_used - v_cash_needed;
  if v_advance < 0 then
    raise exception 'O valor recebido não cobre as baixas: faltam R$ %', public.sales_money(-v_advance);
  end if;
  if v_advance > 0 and v_credit_used > 0 then
    raise exception 'Não sobra crédito novo quando o recebimento já usa crédito: baixe só o que o dinheiro paga';
  end if;

  insert into public.finance_receipts (
    id, organization_id, client_id, client_name, client_company, client_avatar_url, received_on, account_id, method,
    amount, credit_used, advance, note, created_by
  ) values (
    v_id, p_organization_id, v_client.id, v_client.name, v_client.company, coalesce(v_client.company_logo_url, v_client.avatar_url),
    v_received_on, v_account.id, v_method, v_amount, v_credit_used, v_advance, coalesce(p_payload ->> 'note', ''), auth.uid()
  ) returning reference into v_reference;

  if v_amount > 0 then
    insert into public.transactions (
      organization_id, kind, status, title, description, amount, date, method_type, method_label, visual_type,
      visual_avatar_url, created_by, account_id, origin, receipt_id
    ) values (
      p_organization_id, 'income', 'confirmed', coalesce(v_client.company, v_client.name), 'Recebimento ' || v_reference,
      v_amount, v_received_on, v_method,
      case v_method when 'pix' then 'Pix' when 'card' then 'Cartão' when 'boleto' then 'Boleto' when 'cash' then 'Dinheiro' else 'Transferência bancária' end,
      'person', coalesce(v_client.company_logo_url, v_client.avatar_url), auth.uid(), v_account.id, 'charge', v_id
    ) returning id into v_transaction_id;
    update public.finance_receipts set transaction_id = v_transaction_id where id = v_id;
  end if;

  for v_entry in select * from jsonb_array_elements(coalesce(p_payload -> 'allocations', '[]'::jsonb)) loop
    v_settled := coalesce((v_entry ->> 'amount')::bigint, 0);
    if v_settled <= 0 then continue; end if;
    perform public.settle_installment(
      p_organization_id, (v_entry ->> 'installmentId')::uuid, v_settled,
      coalesce((v_entry ->> 'discount')::bigint, 0), coalesce((v_entry ->> 'interest')::bigint, 0),
      v_id, null, v_received_on, v_method, v_transaction_id, 'recebimento ' || v_reference
    );
    select charge_id into v_installment from public.charge_installments where id = (v_entry ->> 'installmentId')::uuid;
    v_charges := array_append(v_charges, v_installment.charge_id);
  end loop;

  -- Uma cobrança só: a movimentação aponta para ela, como a baixa direta, e a ficha da cobrança mostra o recebimento.
  if v_transaction_id is not null and cardinality(array(select distinct unnest(v_charges))) = 1 then
    update public.transactions set charge_id = v_charges[1], category_id = (select category_id from public.charges where id = v_charges[1])
      where id = v_transaction_id;
  end if;

  if v_credit_used > 0 then
    insert into public.client_credits (organization_id, client_id, amount, receipt_id, description)
    values (p_organization_id, v_client.id, -v_credit_used, v_id, 'Usado no recebimento ' || v_reference);
  end if;
  if v_advance > 0 then
    insert into public.client_credits (organization_id, client_id, amount, receipt_id, description)
    values (p_organization_id, v_client.id, v_advance, v_id, 'Sobra do recebimento ' || v_reference);
  end if;

  return v_id;
end;
$$;

-- O estorno do recebimento: as parcelas voltam a dever o que ele quitou, a movimentação é cancelada e o crédito que
-- ele mexeu é desfeito. Se a sobra dele já pagou outra coisa, o estorno espera aquele recebimento ser estornado.
create or replace function public.cancel_finance_receipt(p_organization_id uuid, p_receipt_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_receipt public.finance_receipts%rowtype;
  v_balance bigint;
  v_row record;
begin
  if not public.can_write(p_organization_id) then raise exception 'Sem permissão para alterar o financeiro'; end if;
  select * into v_receipt from public.finance_receipts where id = p_receipt_id and organization_id = p_organization_id for update;
  if not found then raise exception 'Esse recebimento não existe mais'; end if;
  if v_receipt.cancelled_at is not null then return; end if;

  if v_receipt.advance > 0 and v_receipt.client_id is not null then
    perform 1 from public.clients where id = v_receipt.client_id for update;
    select coalesce(sum(amount), 0) into v_balance from public.client_credits where client_id = v_receipt.client_id and cancelled_at is null;
    if v_balance < v_receipt.advance then
      raise exception 'A sobra deste recebimento já foi usada em outro: estorne aquele antes';
    end if;
  end if;

  for v_row in
    select s.id, s.amount, s.installment_id, i.charge_id, i.number
    from public.installment_settlements s join public.charge_installments i on i.id = s.installment_id
    where s.receipt_id = p_receipt_id and s.cancelled_at is null
    for update of i
  loop
    update public.charge_installments set
      received = received - v_row.amount, paid_at = null, paid_method = null, transaction_id = null
    where id = v_row.installment_id;
    update public.installment_settlements set cancelled_at = now() where id = v_row.id;
    insert into public.charge_events (organization_id, charge_id, kind, detail)
    values (p_organization_id, v_row.charge_id, 'reopened', 'Parcela ' || v_row.number || ', estorno do ' || v_receipt.reference);
  end loop;

  update public.transactions set status = 'cancelled' where receipt_id = p_receipt_id;
  update public.client_credits set cancelled_at = now() where receipt_id = p_receipt_id;
  update public.finance_receipts set cancelled_at = now(), cancel_reason = nullif(left(trim(coalesce(p_reason, '')), 300), '')
    where id = p_receipt_id;
end;
$$;

-- A devolução do B1 (nota de crédito sobre a nota de saída). O valor é o das linhas devolvidas, com a mesma
-- proporção de desconto da nota. Ele abate primeiro as parcelas em aberto da própria nota, da última para a
-- primeira; o que passar disso (nota já paga) vira crédito do cliente. O estoque volta se a mercadoria voltou.
create or replace function public.create_sales_credit_note(p_organization_id uuid, p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice public.sales_invoices%rowtype;
  v_line public.sales_invoice_lines%rowtype;
  v_entry jsonb;
  v_quantity numeric;
  v_gross bigint := 0;
  v_amount bigint;
  v_left bigint;
  v_take bigint;
  v_id uuid := gen_random_uuid();
  v_reference text;
  v_issued date := coalesce(nullif(p_payload ->> 'issuedOn', '')::date, public.sales_today());
  v_return boolean := coalesce((p_payload ->> 'returnStock')::boolean, false);
  v_installment record;
begin
  if not public.can_write(p_organization_id) then raise exception 'Sem permissão para alterar as vendas'; end if;
  if char_length(trim(coalesce(p_payload ->> 'reason', ''))) < 2 then raise exception 'Diga o motivo da devolução'; end if;
  if v_issued > public.sales_today() then raise exception 'A devolução não pode ser no futuro'; end if;

  select * into v_invoice from public.sales_invoices
    where id = (p_payload ->> 'invoiceId')::uuid and organization_id = p_organization_id for update;
  if not found then raise exception 'Essa nota não existe mais'; end if;
  if v_invoice.status = 'cancelled' then raise exception 'Essa nota foi cancelada'; end if;

  insert into public.sales_credit_notes (id, organization_id, invoice_id, client_id, client_name, issued_on, amount, return_stock, reason, created_by)
  values (v_id, p_organization_id, v_invoice.id, v_invoice.client_id, v_invoice.client_name, v_issued, 1, v_return, trim(p_payload ->> 'reason'), auth.uid())
  returning reference into v_reference;

  for v_entry in select * from jsonb_array_elements(coalesce(p_payload -> 'lines', '[]'::jsonb)) loop
    v_quantity := (v_entry ->> 'quantity')::numeric;
    if v_quantity is null or v_quantity <= 0 then continue; end if;
    select * into v_line from public.sales_invoice_lines
      where id = (v_entry ->> 'invoiceLineId')::uuid and invoice_id = v_invoice.id for update;
    if not found then raise exception 'Um item não é desta nota'; end if;
    if v_quantity > v_line.quantity - v_line.credited_quantity then
      raise exception 'Dá para devolver só % de %', trim_scale(v_line.quantity - v_line.credited_quantity), v_line.name;
    end if;
    if v_line.track_stock and v_quantity <> trunc(v_quantity) then raise exception 'A quantidade de % precisa ser inteira', v_line.name; end if;

    insert into public.sales_credit_note_lines (organization_id, credit_note_id, invoice_line_id, quantity)
    values (p_organization_id, v_id, v_line.id, v_quantity);
    update public.sales_invoice_lines set credited_quantity = credited_quantity + v_quantity where id = v_line.id;
    v_gross := v_gross + round(v_quantity * v_line.unit_price);

    if v_return and v_line.track_stock and v_line.catalog_item_id is not null then
      perform public.move_stock(p_organization_id, v_line.catalog_item_id, v_quantity::integer, 'return', null, null, v_id, 'Devolução ' || v_reference);
    end if;
  end loop;

  if v_gross = 0 then raise exception 'Escolha ao menos um item para devolver'; end if;
  v_amount := case when v_invoice.subtotal > 0 then round(v_gross * v_invoice.total / v_invoice.subtotal::numeric) else v_gross end;
  if v_amount <= 0 then raise exception 'A devolução precisa ter valor'; end if;
  update public.sales_credit_notes set amount = v_amount where id = v_id;

  v_left := v_amount;
  for v_installment in
    select i.id, i.amount - i.received as open
    from public.charges ch join public.charge_installments i on i.charge_id = ch.id
    where ch.sales_invoice_id = v_invoice.id and ch.cancelled_at is null and i.paid_at is null
    order by i.number desc
  loop
    exit when v_left = 0;
    v_take := least(v_left, v_installment.open);
    perform public.settle_installment(p_organization_id, v_installment.id, v_take, 0, 0, null, v_id, v_issued, 'transfer', null, 'devolução ' || v_reference);
    v_left := v_left - v_take;
  end loop;

  if v_left > 0 then
    if v_invoice.client_id is null then raise exception 'O cliente da nota saiu da base, e o crédito não tem onde ficar'; end if;
    insert into public.client_credits (organization_id, client_id, amount, credit_note_id, description)
    values (p_organization_id, v_invoice.client_id, v_left, v_id, 'Devolução ' || v_reference);
  end if;

  return v_id;
end;
$$;

-- A baixa direta da tela de cobrança passa a conhecer a baixa parcial: pagar quita o que falta da parcela, e reabrir
-- devolve a parcela ao que os recebimentos já tinham quitado. Cobrança que nasceu de nota se cancela pela nota.
create or replace function public.change_charge_payment(
  p_organization_id uuid,
  p_charge_id uuid,
  p_operation text,
  p_installment_id uuid default null,
  p_method public.payment_method default null,
  p_paid_on date default null,
  p_account_id uuid default null
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_charge public.charges%rowtype;
  v_installment public.charge_installments%rowtype;
  v_transaction_id uuid;
  v_method public.payment_method;
  v_date date := coalesce(p_paid_on, (now() at time zone 'America/Sao_Paulo')::date);
  v_settled bigint;
begin
  if not public.can_write(p_organization_id) then
    raise exception 'Sem permissão para alterar o financeiro';
  end if;
  select * into v_charge from public.charges
    where id = p_charge_id and organization_id = p_organization_id for update;
  if not found then raise exception 'Esse registro não existe mais'; end if;

  if p_operation = 'cancel' then
    if v_charge.cancelled_at is not null then return; end if;
    if v_charge.sales_invoice_id is not null then
      raise exception 'Esta cobrança é de uma nota fiscal: cancele pela nota';
    end if;
    if exists (select 1 from public.charge_installments where charge_id = p_charge_id and received > 0) then
      raise exception 'Há parcelas pagas e o registro não pode ser cancelado';
    end if;
    update public.charges set cancelled_at = now() where id = p_charge_id;
    insert into public.charge_events (organization_id, charge_id, kind)
      values (p_organization_id, p_charge_id, 'cancelled');
    return;
  end if;

  if v_charge.cancelled_at is not null then raise exception 'Esse registro foi cancelado'; end if;
  select * into v_installment from public.charge_installments
    where id = p_installment_id and charge_id = p_charge_id and organization_id = p_organization_id for update;
  if not found then raise exception 'Essa parcela não existe mais'; end if;

  if p_operation = 'pay' then
    if v_installment.paid_at is not null then raise exception 'Essa parcela já foi baixada'; end if;
    v_method := coalesce(p_method, v_charge.method);
    insert into public.transactions (
      organization_id, kind, status, title, description, amount, date,
      method_type, method_label, visual_type, visual_avatar_url, charge_id, created_by,
      account_id, category_id, origin
    ) values (
      p_organization_id,
      case when v_charge.direction = 'outgoing' then 'expense'::public.transaction_kind else 'income'::public.transaction_kind end,
      'confirmed', coalesce(v_charge.client_company, v_charge.client_name, v_charge.title),
      'Parcela ' || v_installment.number || ' de ' || v_charge.title, v_installment.amount - v_installment.received, v_date,
      v_method,
      case v_method when 'pix' then 'Pix' when 'card' then 'Cartão' when 'boleto' then 'Boleto'
        when 'cash' then 'Dinheiro' else 'Transferência bancária' end,
      'person', coalesce(v_charge.client_avatar_url, v_charge.image_url), p_charge_id, auth.uid(),
      coalesce(p_account_id, v_charge.account_id), v_charge.category_id, 'charge'
    ) returning id into v_transaction_id;
    update public.charge_installments
      set paid_at = (v_date + time '12:00') at time zone 'UTC', paid_method = v_method, received = amount,
          reported = false, transaction_id = v_transaction_id
      where id = p_installment_id;
    insert into public.charge_events (organization_id, charge_id, kind, detail)
      values (p_organization_id, p_charge_id, 'paid', 'Parcela ' || v_installment.number);
  elsif p_operation = 'reopen' then
    if v_installment.paid_at is null then raise exception 'Essa parcela ainda está em aberto'; end if;
    select coalesce(sum(amount), 0) into v_settled from public.installment_settlements
      where installment_id = p_installment_id and cancelled_at is null;
    if v_settled = v_installment.amount then
      raise exception 'Essa parcela foi quitada por recebimento ou devolução: estorne por lá';
    end if;
    update public.charge_installments
      set paid_at = null, paid_method = null, reported = false, transaction_id = null, received = v_settled
      where id = p_installment_id;
    delete from public.transactions
      where id = v_installment.transaction_id and organization_id = p_organization_id and receipt_id is null;
    insert into public.charge_events (organization_id, charge_id, kind, detail)
      values (p_organization_id, p_charge_id, 'reopened', 'Parcela ' || v_installment.number);
  else
    raise exception 'Operação inválida';
  end if;
end;
$$;

-- 6. Gatilhos --------------------------------------------------------------------------------------------------

create trigger sales_orders_set_reference before insert on public.sales_orders
  for each row execute function public.set_reference('sales_order', 'PED');
create trigger sales_deliveries_set_reference before insert on public.sales_deliveries
  for each row execute function public.set_reference('sales_delivery', 'ENT');
create trigger sales_invoices_set_reference before insert on public.sales_invoices
  for each row execute function public.set_reference('sales_invoice', 'NF');
create trigger sales_credit_notes_set_reference before insert on public.sales_credit_notes
  for each row execute function public.set_reference('sales_credit_note', 'DEV');
create trigger finance_receipts_set_reference before insert on public.finance_receipts
  for each row execute function public.set_reference('receipt', 'REC');

create trigger sales_orders_set_updated_at before update on public.sales_orders
  for each row execute function public.set_updated_at();
create trigger sales_invoices_set_updated_at before update on public.sales_invoices
  for each row execute function public.set_updated_at();

create trigger sales_orders_client_same_organization before insert or update of client_id, organization_id on public.sales_orders
  for each row execute function public.assert_same_organization('clients', 'client_id');
create trigger sales_orders_quote_same_organization before insert or update of quote_id, organization_id on public.sales_orders
  for each row execute function public.assert_same_organization('quotes', 'quote_id');
create trigger sales_order_lines_order_same_organization before insert or update of order_id, organization_id on public.sales_order_lines
  for each row execute function public.assert_same_organization('sales_orders', 'order_id');
create trigger sales_deliveries_order_same_organization before insert or update of order_id, organization_id on public.sales_deliveries
  for each row execute function public.assert_same_organization('sales_orders', 'order_id');
create trigger sales_invoices_client_same_organization before insert or update of client_id, organization_id on public.sales_invoices
  for each row execute function public.assert_same_organization('clients', 'client_id');
create trigger sales_invoices_order_same_organization before insert or update of order_id, organization_id on public.sales_invoices
  for each row execute function public.assert_same_organization('sales_orders', 'order_id');
create trigger finance_receipts_client_same_organization before insert or update of client_id, organization_id on public.finance_receipts
  for each row execute function public.assert_same_organization('clients', 'client_id');
create trigger finance_receipts_account_same_organization before insert or update of account_id, organization_id on public.finance_receipts
  for each row execute function public.assert_same_organization('finance_accounts', 'account_id');
create trigger client_credits_client_same_organization before insert or update of client_id, organization_id on public.client_credits
  for each row execute function public.assert_same_organization('clients', 'client_id');
create trigger stock_movements_item_same_organization before insert or update of catalog_item_id, organization_id on public.stock_movements
  for each row execute function public.assert_same_organization('catalog_items', 'catalog_item_id');

create trigger stock_movements_apply after insert on public.stock_movements
  for each row execute function public.apply_stock_movement();
create trigger catalog_items_log_stock after insert or update of stock_quantity on public.catalog_items
  for each row execute function public.log_catalog_stock_change();

-- O que já existe: o saldo informado vira a abertura do histórico, para a soma dos movimentos bater com ele.
-- O saldo já está no item: a abertura entra só no histórico, sem o gatilho somar de novo.
select set_config('app.stock_sync', 'on', true);
insert into public.stock_movements (organization_id, catalog_item_id, kind, quantity, note)
select organization_id, id, 'opening', stock_quantity, 'Saldo inicial'
from public.catalog_items where stock_quantity is not null and stock_quantity <> 0;
select set_config('app.stock_sync', '', true);

-- 7. Grants -------------------------------------------------------------------------------------------------------

revoke execute on function public.apply_stock_movement() from public, anon, authenticated;
revoke execute on function public.log_catalog_stock_change() from public, anon, authenticated;
revoke execute on function public.move_stock(uuid, uuid, integer, public.stock_movement_kind, uuid, uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.sales_client(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.assert_credit_limit(uuid, bigint, uuid) from public, anon, authenticated;
revoke execute on function public.settle_installment(uuid, uuid, bigint, bigint, bigint, uuid, uuid, date, public.payment_method, uuid, text) from public, anon, authenticated;

revoke all on function public.sales_today() from public, anon;
revoke execute on function public.sales_money(bigint) from public, anon, authenticated;
revoke all on function public.save_sales_order(uuid, jsonb, uuid) from public, anon;
revoke all on function public.create_sales_order_from_quote(uuid, uuid) from public, anon;
revoke all on function public.change_sales_order(uuid, uuid, text, text) from public, anon;
revoke all on function public.create_sales_delivery(uuid, uuid, date, jsonb, text) from public, anon;
revoke all on function public.cancel_sales_delivery(uuid, uuid) from public, anon;
revoke all on function public.create_sales_invoice(uuid, jsonb, uuid, text) from public, anon;
revoke all on function public.reconcile_sales_invoice(uuid, uuid, jsonb) from public, anon;
revoke all on function public.reject_sales_invoice(uuid, uuid, text) from public, anon;
revoke all on function public.cancel_sales_invoice(uuid, uuid, text) from public, anon;
revoke all on function public.create_finance_receipt(uuid, jsonb) from public, anon;
revoke all on function public.cancel_finance_receipt(uuid, uuid, text) from public, anon;
revoke all on function public.create_sales_credit_note(uuid, jsonb) from public, anon;

grant execute on function public.sales_today() to authenticated;
grant execute on function public.save_sales_order(uuid, jsonb, uuid) to authenticated;
grant execute on function public.create_sales_order_from_quote(uuid, uuid) to authenticated;
grant execute on function public.change_sales_order(uuid, uuid, text, text) to authenticated;
grant execute on function public.create_sales_delivery(uuid, uuid, date, jsonb, text) to authenticated;
grant execute on function public.cancel_sales_delivery(uuid, uuid) to authenticated;
grant execute on function public.create_sales_invoice(uuid, jsonb, uuid, text) to authenticated;
grant execute on function public.reconcile_sales_invoice(uuid, uuid, jsonb) to authenticated;
grant execute on function public.reject_sales_invoice(uuid, uuid, text) to authenticated;
grant execute on function public.cancel_sales_invoice(uuid, uuid, text) to authenticated;
grant execute on function public.create_finance_receipt(uuid, jsonb) to authenticated;
grant execute on function public.cancel_finance_receipt(uuid, uuid, text) to authenticated;
grant execute on function public.create_sales_credit_note(uuid, jsonb) to authenticated;

grant select on public.catalog_stock_levels to authenticated;
grant select on public.client_credit_balances to authenticated;
grant select on public.client_balances to authenticated;
