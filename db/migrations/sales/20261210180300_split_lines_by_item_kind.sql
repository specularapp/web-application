-- A venda de produto e de serviço no mesmo pedido, cada um na sua nota (2026-12-10, a pedido: "para termos venda tanto
-- de produto quanto serviço segmentado"). O pedido aceita os dois juntos, como o cliente compra; a nota não: NF-e é de
-- mercadoria e NFS-e é de serviço, e uma nota com o tipo errado volta recusada pela Sefaz ou pela prefeitura.
--
-- O tipo da linha sai da unidade, que desde a migração do catálogo de hoje é a fronteira entre os dois: projeto, hora
-- e mês são serviço; o resto é unidade física de produto. Gravado como coluna gerada para a leitura não repetir a
-- regra, e conferido na nota por um gatilho, sem reescrever as funções de venda que já gravam as linhas.

-- 1. Colunas -------------------------------------------------------------------------------------------------------

alter table public.sales_order_lines
  add column item_kind public.catalog_kind generated always as (
    case when unit in ('project', 'hour', 'month') then 'service'::public.catalog_kind else 'product'::public.catalog_kind end
  ) stored;

alter table public.sales_invoice_lines
  add column item_kind public.catalog_kind generated always as (
    case when unit in ('project', 'hour', 'month') then 'service'::public.catalog_kind else 'product'::public.catalog_kind end
  ) stored;

-- 2. Funções -------------------------------------------------------------------------------------------------------

-- Depois de gravada, porque a coluna gerada só existe depois do gatilho de antes. O erro desfaz a nota inteira, com o
-- título a receber que nasceria junto.
create or replace function public.check_invoice_line_kind()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind public.sales_invoice_kind;
begin
  select kind into v_kind from public.sales_invoices where id = new.invoice_id;
  if v_kind = 'nfe' and new.item_kind = 'service' then
    raise exception 'A NF-e é só de produto: % é serviço e vai numa NFS-e', new.name;
  end if;
  if v_kind = 'nfse' and new.item_kind = 'product' then
    raise exception 'A NFS-e é só de serviço: % é produto e vai numa NF-e', new.name;
  end if;
  return null;
end;
$$;

-- 3. Gatilhos ------------------------------------------------------------------------------------------------------

create trigger sales_invoice_lines_check_kind
  after insert on public.sales_invoice_lines
  for each row execute function public.check_invoice_line_kind();

-- 4. Grants --------------------------------------------------------------------------------------------------------

revoke execute on function public.check_invoice_line_kind() from public, anon, authenticated;
