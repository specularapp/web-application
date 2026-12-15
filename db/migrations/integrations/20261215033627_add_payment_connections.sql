-- As contas de recebimento de cada equipe (2026-12-15, a pedido: "gerar link de pagamento e Pix pela Stripe, só que
-- cada usuário terá que autenticar com sua conta Stripe se quiser, Mercado Pago também", e "coloque mais meios de
-- pagamento comuns"). Uma conta por provedor e por equipe; a chave secreta chega cifrada pelo servidor
-- (`sealSecret`) e a tela nunca lê a cifra: só o provedor, o nome que o provedor devolveu e quem conectou.

create table public.payment_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  provider text not null check (provider in ('stripe', 'mercadopago', 'asaas', 'pagarme')),
  -- O nome ou o e-mail da conta, como o provedor respondeu na conferência da chave.
  account_label text not null default '' check (char_length(account_label) <= 120),
  -- Produção ou teste, lido da própria chave: o link de teste não cobra ninguém.
  live boolean not null default true,
  secret_cipher text not null check (char_length(secret_cipher) between 20 and 4000),
  connected_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_connections_one_per_provider unique (organization_id, provider)
);

create trigger payment_connections_set_updated_at
  before update on public.payment_connections
  for each row execute function public.set_updated_at();

alter table public.payment_connections enable row level security;

create policy payment_connections_select on public.payment_connections
  for select to authenticated using (public.is_member(organization_id));
create policy payment_connections_insert on public.payment_connections
  for insert to authenticated
  with check (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));
create policy payment_connections_update on public.payment_connections
  for update to authenticated
  using (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]))
  with check (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));
create policy payment_connections_delete on public.payment_connections
  for delete to authenticated
  using (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));

-- A tela lê tudo menos a cifra; quem gera a cobrança lê a cifra pelo servidor, com a chave de serviço.
revoke all on public.payment_connections from anon, authenticated;
grant select (id, organization_id, provider, account_label, live, connected_by, created_at, updated_at) on public.payment_connections to authenticated;
grant insert, update, delete on public.payment_connections to authenticated;
grant all on public.payment_connections to service_role;
