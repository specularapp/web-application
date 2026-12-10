-- O controle de estoque (2026-12-10, a pedido: "faça também a parte para controle de estoque"). O saldo por item, a
-- reserva dos pedidos abertos e o histórico já existiam desde a venda (`stock_movements`, `catalog_stock_levels`, a
-- baixa na entrega e na nota avulsa, a volta na devolução). Faltava operar o estoque fora da venda:
--
--   entrada: compra ou produção, com o fornecedor, o custo unitário e o documento de compra;
--   saída: perda, avaria, uso interno ou amostra, nunca além do que há;
--   ajuste: a contagem do inventário, que grava a diferença entre o contado e o saldo.
--
-- Toda operação passa por `register_stock_movement`, que trava o item e confere tudo de uma vez; a tabela segue só com
-- policy de leitura, como na venda. A entrada com custo recalcula o custo do produto pela média ponderada, o custo
-- médio dos ERPs. E quando um movimento leva o saldo até o mínimo de aviso, a equipe recebe a notificação.

-- 1. Tipos e colunas -----------------------------------------------------------------------------------------------

create type public.stock_reason as enum ('purchase', 'production', 'loss', 'damage', 'internal_use', 'sample', 'count', 'other');

alter table public.stock_movements
  add column reason public.stock_reason,
  add column supplier_id uuid references public.clients (id) on delete set null,
  add column unit_cost bigint check (unit_cost is null or unit_cost between 0 and 999999999999),
  add column document_number text check (public.text_len_ok(document_number, 1, 40)),
  -- Cada operação tem os motivos dela; os movimentos dos documentos de venda não têm motivo, o documento é o motivo.
  add constraint stock_movements_reason_by_kind check (
    case kind
      when 'entry' then reason in ('purchase', 'production', 'other')
      when 'exit' then reason in ('loss', 'damage', 'internal_use', 'sample', 'other')
      when 'adjustment' then reason is null or reason in ('count', 'other')
      else reason is null
    end
  ),
  -- Fornecedor e custo são da entrada: na saída e no ajuste não há quem venda nem quanto custou.
  add constraint stock_movements_entry_fields check (kind = 'entry' or (supplier_id is null and unit_cost is null));

-- 2. Índices -------------------------------------------------------------------------------------------------------

create index stock_movements_supplier_idx on public.stock_movements (supplier_id) where supplier_id is not null;
create index stock_movements_organization_kind_idx on public.stock_movements (organization_id, kind, created_at desc);

-- 3. RLS: a tabela já nasceu com a leitura para a equipe e sem escrita; a escrita é a função abaixo ------------------

-- 4. Funções -------------------------------------------------------------------------------------------------------

create or replace function public.register_stock_movement(p_organization_id uuid, p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.catalog_items%rowtype;
  v_kind public.stock_movement_kind := nullif(p_payload ->> 'kind', '')::public.stock_movement_kind;
  v_reason public.stock_reason := nullif(p_payload ->> 'reason', '')::public.stock_reason;
  v_note text := btrim(coalesce(p_payload ->> 'note', ''));
  v_supplier uuid := nullif(p_payload ->> 'supplierId', '')::uuid;
  v_unit_cost bigint := nullif(p_payload ->> 'unitCost', '')::bigint;
  v_document text := nullif(btrim(coalesce(p_payload ->> 'documentNumber', '')), '');
  v_supplier_kind public.client_kind;
  v_on_hand integer;
  v_quantity integer;
  v_counted integer;
  v_id uuid;
begin
  if not public.can_write(p_organization_id) then
    raise exception 'Sem permissão para movimentar o estoque';
  end if;
  if v_kind is null or v_kind not in ('entry', 'exit', 'adjustment') then
    raise exception 'Escolha entrada, saída ou ajuste';
  end if;
  if char_length(v_note) > 300 then
    raise exception 'A observação está longa demais';
  end if;

  select * into v_item from public.catalog_items
    where id = nullif(p_payload ->> 'itemId', '')::uuid and organization_id = p_organization_id
    for update;
  if not found then raise exception 'Esse produto não está mais no catálogo'; end if;
  if v_item.kind <> 'product' then raise exception 'Serviço não tem estoque'; end if;
  if not v_item.track_stock then
    raise exception '% não controla estoque. Ligue o controle na ficha do produto', v_item.name;
  end if;

  v_on_hand := coalesce(v_item.stock_quantity, 0);

  if v_kind = 'adjustment' then
    v_counted := nullif(p_payload ->> 'counted', '')::integer;
    if v_counted is null or v_counted < 0 then raise exception 'Informe a quantidade contada'; end if;
    v_quantity := v_counted - v_on_hand;
    if v_quantity = 0 then raise exception 'A contagem bate com o saldo: não há o que ajustar'; end if;
    v_reason := coalesce(v_reason, 'count');
    v_supplier := null;
    v_unit_cost := null;
  else
    v_quantity := nullif(p_payload ->> 'quantity', '')::integer;
    if v_quantity is null or v_quantity <= 0 then raise exception 'A quantidade precisa ser maior que zero'; end if;
    if v_reason is null then raise exception 'Escolha o motivo'; end if;
    if v_kind = 'exit' then
      if v_quantity > v_on_hand then
        raise exception 'Estoque insuficiente de %: há %, e a saída pede %', v_item.name, v_on_hand, v_quantity;
      end if;
      v_quantity := -v_quantity;
      v_supplier := null;
      v_unit_cost := null;
    end if;
  end if;

  if v_reason = 'other' and v_note = '' then
    raise exception 'Diga na observação o que aconteceu';
  end if;

  if v_supplier is not null then
    select kind into v_supplier_kind from public.clients where id = v_supplier and organization_id = p_organization_id;
    if not found then raise exception 'Esse fornecedor não está mais na base'; end if;
    if v_supplier_kind = 'customer' then raise exception 'Escolha um contato cadastrado como fornecedor'; end if;
  end if;

  insert into public.stock_movements (
    organization_id, catalog_item_id, kind, quantity, reason, supplier_id, unit_cost, document_number, note, created_by
  )
  values (
    p_organization_id, v_item.id, v_kind, v_quantity, v_reason, v_supplier, v_unit_cost, v_document, v_note, auth.uid()
  )
  returning id into v_id;

  -- O custo médio: o que já havia pelo custo de antes, mais o que entrou pelo custo da compra.
  if v_kind = 'entry' and v_unit_cost is not null then
    update public.catalog_items
      set cost = case
        when v_item.cost is null or v_on_hand <= 0 then v_unit_cost
        else round((v_on_hand::numeric * v_item.cost + v_quantity::numeric * v_unit_cost) / (v_on_hand + v_quantity))::bigint
      end
      where id = v_item.id;
  end if;

  return v_id;
end;
$$;

-- O aviso de estoque baixo: só quando o movimento atravessa o mínimo, e não a cada saída abaixo dele, para a equipe
-- receber um recado por vez. Vai para quem vende e opera (dono, administrador e membro), e não para o cargo de tarefas.
-- Roda depois de `stock_movements_apply` (os gatilhos de depois correm em ordem de nome), com o saldo já atualizado.
create or replace function public.warn_low_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.catalog_items%rowtype;
  v_now integer;
  v_before integer;
begin
  if new.kind = 'opening' then
    return null;
  end if;

  select * into v_item from public.catalog_items where id = new.catalog_item_id;
  if not found or not v_item.track_stock or v_item.stock_minimum is null then
    return null;
  end if;

  v_now := coalesce(v_item.stock_quantity, 0);
  v_before := v_now - new.quantity;
  if not (v_before > v_item.stock_minimum and v_now <= v_item.stock_minimum) then
    return null;
  end if;

  insert into public.notifications (organization_id, user_id, kind, title, description, action_label, action_href)
  select
    v_item.organization_id,
    m.user_id,
    'acao',
    case when v_now <= 0 then 'Esgotado: ' else 'Estoque baixo: ' end || left(v_item.name, 100),
    case
      when v_now <= 0 then format('%s acabou. Dê entrada para voltar a entregar.', left(v_item.name, 120))
      else format('Restam %s em estoque, e o aviso é em %s.', v_now, v_item.stock_minimum)
    end,
    'Ver estoque',
    '/estoque'
  from public.organization_members m
  where m.organization_id = v_item.organization_id and m.role in ('owner', 'admin', 'member');

  return null;
end;
$$;

-- 5. Gatilhos ------------------------------------------------------------------------------------------------------

create trigger stock_movements_supplier_same_organization
  before insert or update of supplier_id, organization_id on public.stock_movements
  for each row execute function public.assert_same_organization('clients', 'supplier_id');

create trigger stock_movements_warn_low
  after insert on public.stock_movements
  for each row execute function public.warn_low_stock();

-- 6. Grants --------------------------------------------------------------------------------------------------------

revoke execute on function public.warn_low_stock() from public, anon, authenticated;
revoke all on function public.register_stock_movement(uuid, jsonb) from public, anon;
grant execute on function public.register_stock_movement(uuid, jsonb) to authenticated;
