-- Produto e serviço separados de verdade (2026-12-10, a pedido: "faça uma parte de produto dentro do nosso sistema,
-- para termos venda tanto de produto quanto serviço segmentado"). Os dois já dividiam a ficha, e o que mudava era só o
-- que a tela mostrava; agora o banco garante a fronteira:
--
--   serviço é cobrado por projeto, hora ou mês, não tem estoque nem unidade física, e guarda o código do serviço que a
--   NFS-e pede (o item da lista da LC 116 ou o código de tributação da prefeitura);
--   produto é contado numa unidade física (unidade, caixa, pacote, kit, rolo, metro, metro quadrado ou quilo) e guarda
--   o que a NF-e e a prateleira pedem: código interno (SKU), código de barras, NCM e marca.
--
-- É a unidade que separa os dois daqui em diante, e por isso a linha do pedido e da nota sabe o tipo pela unidade.

-- 1. O que já existe entra na regra antes dela valer ---------------------------------------------------------------

-- Produto sem estoque cobrado por mês, hora ou projeto, como a hospedagem que a ficha antiga chamava de produto sob
-- demanda, é serviço: vira serviço com a cobrança que já tinha.
update public.catalog_items
  set kind = 'service'
  where kind = 'product' and stock_quantity is null and unit in ('project', 'hour', 'month');

-- Produto com estoque e cobrança de serviço é ficha montada errada: passa a ser contado por unidade.
update public.catalog_items
  set unit = 'unit'
  where kind = 'product' and unit in ('project', 'hour', 'month');

-- Serviço cobrado por unidade passa a ser por projeto, que é a entrega fechada que a unidade queria dizer.
update public.catalog_items
  set unit = 'project'
  where kind = 'service' and unit not in ('project', 'hour', 'month');

-- 2. Colunas e regras ------------------------------------------------------------------------------------------------

alter table public.catalog_items
  add column sku text check (sku is null or sku ~ '^[0-9A-Za-z._/-]{1,40}$'),
  add column barcode text check (barcode is null or barcode ~ '^(\d{8}|\d{12}|\d{13}|\d{14})$'),
  add column ncm text check (ncm is null or ncm ~ '^\d{8}$'),
  add column brand text check (public.text_len_ok(brand, 1, 60)),
  add column service_code text check (service_code is null or service_code ~ '^[0-9A-Za-z./-]{1,20}$'),
  add constraint catalog_items_unit_by_kind check (
    case kind
      when 'service' then unit in ('project', 'hour', 'month')
      else unit not in ('project', 'hour', 'month')
    end
  ),
  -- O campo do outro tipo preenchido é ficha montada errada, como já era com estoque e revisões.
  add constraint catalog_items_segment_fields check (
    case kind
      when 'service' then num_nonnulls(sku, barcode, ncm, brand) = 0
      else service_code is null
    end
  );

-- 3. Índices -------------------------------------------------------------------------------------------------------

-- Código interno e código de barras identificam o produto na equipe: dois itens com o mesmo seria a mesma prateleira.
create unique index catalog_items_sku_idx on public.catalog_items (organization_id, lower(sku)) where sku is not null;
create unique index catalog_items_barcode_idx on public.catalog_items (organization_id, barcode) where barcode is not null;
