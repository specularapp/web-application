-- As movimentações de recebimento (2026-12-18, a pedido: "integrarmos a conciliação, o tanto cobrado e o quanto
-- recebeu" e "quando é gerado um Pix na conversa, precisa criar por padrão um contas a receber"). Cada Pix ou link
-- gerado na conversa vira uma linha: o que se cobrou, a conta a receber que nasceu junto e, quando o provedor confirma,
-- o que entrou, a tarifa descontada, o líquido e a data em que o dinheiro fica livre. Escrita só pelo servidor.

create table public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  -- `chave` é o Pix pela chave da conta, sem provedor: a baixa é manual.
  provider text not null check (provider in ('chave', 'stripe', 'mercadopago', 'asaas', 'pagarme')),
  kind text not null check (kind in ('pix', 'link')),
  reference text not null check (char_length(reference) between 3 and 64),
  -- O id do pagamento (Pix do Mercado Pago) ou do link no provedor.
  external_id text check (external_id is null or char_length(external_id) <= 120),
  -- O id do pagamento que quitou um link, quando o provedor confirma.
  payment_id text check (payment_id is null or char_length(payment_id) <= 120),
  title text not null default '' check (char_length(title) <= 160),
  amount bigint not null check (amount >= 0),
  fee bigint not null default 0 check (fee >= 0),
  net bigint check (net is null or net >= 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunded', 'cancelled')),
  provider_status text check (provider_status is null or char_length(provider_status) <= 40),
  paid_at timestamptz,
  release_at timestamptz,
  -- A baixa na conta a receber e a tarifa no financeiro já foram lançadas.
  reconciled_at timestamptz,
  charge_id uuid references public.charges (id) on delete set null,
  conversation_id uuid references public.inbox_conversations (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_transactions_reference_unique unique (organization_id, reference)
);

create index payment_transactions_organization_idx on public.payment_transactions (organization_id, created_at desc);
create index payment_transactions_pending_idx on public.payment_transactions (organization_id) where reconciled_at is null;

create trigger payment_transactions_set_updated_at
  before update on public.payment_transactions
  for each row execute function public.set_updated_at();

alter table public.payment_transactions enable row level security;

create policy payment_transactions_select on public.payment_transactions
  for select to authenticated using (public.is_member(organization_id));

revoke all on public.payment_transactions from anon, authenticated;
grant select on public.payment_transactions to authenticated;
grant all on public.payment_transactions to service_role;
