"use client";

import { BarcodeIcon, CheckIcon, CoinsIcon, ListChecksIcon, PackageIcon, PercentIcon, ShieldCheckIcon, TagIcon, TimerIcon, UploadSimpleIcon, XIcon } from "@/components/ui/icon";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FieldAffix } from "@/components/ui/field-shell";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TagInput } from "@/components/ui/tag-input";
import { TagPicker } from "@/components/ui/tag-picker";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/providers/toast-provider";
import { SOURCE_MAX_BYTES } from "@/lib/images/compress";
import { callAction } from "@/lib/action";
import { onlyDigits } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import { removeImage, uploadImage } from "@/features/uploads/upload";
import { saveCatalogItemAction } from "../actions";
import { catalogTagCatalog } from "../tags";
import { catalogHueFor, kindLabels, kindTones, scopeCopy, unitLabels, type CatalogScope } from "../list-options";
import { catalogLimits, MAX_LIST_ITEMS, MAX_TAGS, type CatalogFormInput } from "../schemas";
import type { CatalogItem, CatalogKind, CatalogUnit } from "../summary";
import { defaultUnit, unitsFor } from "../units";
import { CatalogArtwork } from "./catalog-artwork";
import styles from "./catalog-form-dialog.module.css";

/** O que a janela edita: um item da lista (que já é a ficha inteira) ou `"new"` para criar. Nulo fecha. */
export type CatalogEditor = CatalogItem | "new" | null;

export type CatalogFormDialogProps = {
  editor: CatalogEditor;
  /** O tipo da tela (2026-12-10): o item novo nasce nele, e a janela mostra só os campos dele. */
  scope: CatalogScope;
  /** As categorias que já existem na base, para sugerir enquanto a pessoa digita. */
  categories: string[];
  onClose: () => void;
  /** Depois de salvar com sucesso, além de fechar. */
  onSaved: () => void;
};

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/* Serviço é cobrado por projeto, hora ou mês; produto, numa unidade física. A janela oferece só as do tipo. */
const unitOptionsFor = (kind: CatalogKind) => unitsFor(kind).map((value) => ({ value, label: capitalize(unitLabels[value]) }));

/* O formulário guarda texto cru (dinheiro e contagens em dígitos, como a máscara do campo pede); a ficha
   guarda tipos. A conversão mora aqui, num lugar só. */
function valuesOf(scope: CatalogScope, item?: CatalogItem) {
  const digits = (value: number | null | undefined) => (value === null || value === undefined ? "" : String(value));
  const kind: CatalogKind = item?.kind ?? scope;
  return {
    kind,
    name: item?.name ?? "",
    description: item?.description ?? "",
    category: item?.category ?? "",
    price: digits(item?.price),
    unit: item?.unit ?? defaultUnit[kind],
    sku: item?.sku ?? "",
    barcode: item?.barcode ?? "",
    ncm: item?.ncm ?? "",
    brand: item?.brand ?? "",
    serviceCode: item?.serviceCode ?? "",
    cost: digits(item?.cost),
    maxDiscount: digits(item?.maxDiscount ?? 10),
    supportDays: digits(item?.supportDays),
    durationMin: digits(item?.duration?.min),
    durationMax: digits(item?.duration?.max),
    revisions: digits(item?.revisions),
    stockQuantity: digits(item?.stock?.quantity),
    stockCapacity: digits(item?.stock?.capacity),
    stockMinimum: digits(item?.stock?.minimum),
    deliverables: item?.deliverables ?? [],
    requirements: item?.requirements ?? [],
    tags: item?.tags ?? [],
    notes: item?.notes ?? "",
    active: item?.active ?? true,
  };
}

type Values = ReturnType<typeof valuesOf>;

const intOrNull = (value: string) => (value === "" ? null : Number(value));

/* Só o que foi criado aqui é desfeito: o endereço que veio da ficha é de fora. */
function revokeLocal(url: string | null) {
  if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
}

/* Os segmentos da janela, no modelo do adicionar do WhatsApp em configurações (2026-12-08, a pedido: "tudo em
   cadastro, nos adicionar, precisa usar o mesmo modelo"): o item, o preço com as condições e o escopo. */
type Step = "item" | "price" | "scope";

/* Onde mora cada campo: um erro do servidor nele leva a pessoa para o segmento certo. */
const fieldSteps: Record<string, Step> = {
  kind: "item",
  name: "item",
  category: "item",
  description: "item",
  tags: "item",
  sku: "item",
  barcode: "item",
  ncm: "item",
  brand: "item",
  serviceCode: "item",
  price: "price",
  unit: "price",
  cost: "price",
  maxDiscount: "price",
  durationMin: "price",
  durationMax: "price",
  revisions: "price",
  supportDays: "price",
  stockQuantity: "price",
  stockCapacity: "price",
  stockMinimum: "price",
  deliverables: "scope",
  requirements: "scope",
  notes: "scope",
};

const durationText = (min: string, max: string) => (min === "" ? "Prazo a combinar" : max === "" || max === min ? `${min} dias` : `${min} a ${max} dias`);

/**
 * A ficha de produto ou serviço para criar e para editar, na janela em segmentos da casa (2026-12-08, a pedido: "precisa
 * usar o mesmo modelo que temos para adicionar igual em configuração"), a mesma do detalhe e do conectar do WhatsApp:
 * à esquerda os segmentos (o item; o preço com prazo, revisões ou estoque; e o escopo), no alto do quadro a identidade
 * do item vestida com o rascunho (a arte, o nome, a categoria, o preço, a margem e o desconto máximo), e embaixo
 * cancelar e salvar. No celular a coluna vira fila e salvar e sair vão para a barra flutuante do menu. O estado é local
 * e o envio é a action, que valida com zod de novo no servidor; erro de campo leva ao segmento do campo, e sucesso
 * avisa e fecha. Cada abertura monta a janela de novo, então o formulário nasce limpo.
 */
export function CatalogFormDialog({ editor, scope, categories, onClose, onSaved }: CatalogFormDialogProps) {
  if (editor === null) return null;
  return editor === "new" ? <CatalogForm key="novo" scope={scope} categories={categories} onClose={onClose} onSaved={onSaved} /> : <CatalogForm key={editor.id} scope={scope} item={editor} categories={categories} onClose={onClose} onSaved={onSaved} />;
}

function CatalogForm({ scope, item, categories, onClose, onSaved }: { scope: CatalogScope; item?: CatalogItem; categories: string[]; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [values, setValues] = useState<Values>(() => valuesOf(scope, item));
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<Step>("item");
  const editing = Boolean(item);
  const categoriesId = useId();
  const form = useRef<HTMLFormElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // No celular salvar e sair moram na barra flutuante do menu, acima da bandeja, e o pé some. O disparo
  // é o mesmo envio do formulário, então a validação e a action valem igual.
  const floating: FloatingActions = {
    primary: { label: saving ? "Salvando" : editing ? "Salvar" : "Criar", loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Cancelar", onClick: onClose },
  };

  // O endereço local da imagem escolhida é desfeito quando outro o substitui ou a janela fecha.
  //
  // O **arquivo** fica guardado ao lado do endereço (2026-09-16, correção): até aqui só o `blob:` existia, e
  // ele vive apenas nesta aba, então salvar gravava o item e a imagem sumia no recarregamento seguinte. Quem
  // sobe é `uploadImage`, depois do salvamento, porque o caminho no Storage é a pasta do registro.
  const [imageUrl, setImageUrl] = useState<string | null>(item?.imageUrl ?? null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  useEffect(() => () => revokeLocal(imageUrl), [imageUrl]);

  const pickImage = (file: File | null) => {
    if (file && file.size > SOURCE_MAX_BYTES) {
      toast({ title: "Imagem grande demais", description: "A imagem passa de 25 MB. Escolha uma menor.", tone: "warning" });
      return;
    }
    setImageUrl(file ? URL.createObjectURL(file) : null);
    setImageFile(file);
  };

  /* Sobe a imagem escolhida, ou tira a que havia. Devolve a mensagem de erro, ou nada quando deu certo. */
  const saveImage = async (id: string) => {
    if (imageFile) {
      const sent = await uploadImage("catalog-image", id, imageFile);
      return sent.ok ? undefined : sent.error;
    }
    if (item?.imageUrl && !imageUrl) {
      const cleared = await removeImage("catalog-image", id);
      return cleared.ok ? undefined : cleared.error;
    }
    return undefined;
  };

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (error) setError(null);
  };

  const digitsOf = (key: keyof Values) => (event: { target: { value: string } }) => set(key, onlyDigits(event.target.value) as never);

  const service = values.kind === "service";
  const copy = scopeCopy[values.kind];
  const hasStock = values.stockQuantity !== "" || values.stockCapacity !== "" || values.stockMinimum !== "";
  /* O saldo de quem já controla estoque muda pela tela de estoque, com o motivo; a ficha só o mostra. */
  const stockLocked = Boolean(item?.stock);

  const close = () => {
    if (!saving) onClose();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);

    const input: CatalogFormInput = {
      id: item?.id,
      kind: values.kind,
      name: values.name,
      description: values.description,
      category: values.category,
      price: Number(values.price || 0),
      unit: values.unit,
      cost: intOrNull(values.cost),
      maxDiscount: Number(values.maxDiscount || 0),
      supportDays: intOrNull(values.supportDays),
      duration: service && (values.durationMin !== "" || values.durationMax !== "") ? { min: Number(values.durationMin || 0), max: Number(values.durationMax || values.durationMin || 0) } : null,
      revisions: service ? intOrNull(values.revisions) : null,
      stock: !service && hasStock ? { quantity: Number(values.stockQuantity || 0), capacity: Number(values.stockCapacity || 0), minimum: Number(values.stockMinimum || 0) } : null,
      deliverables: values.deliverables,
      requirements: values.requirements,
      tags: values.tags,
      notes: values.notes,
      active: values.active,
      sku: service ? "" : values.sku,
      barcode: service ? "" : values.barcode,
      ncm: service ? "" : values.ncm,
      brand: service ? "" : values.brand,
      serviceCode: service ? values.serviceCode : "",
    };

    const result = await callAction(saveCatalogItemAction(input));

    if (!result.ok) {
      setSaving(false);
      setError({ field: result.field, message: result.error });
      /* O erro de campo abre o segmento onde o campo mora, para a pessoa ver o que corrigir. */
      const target = result.field ? fieldSteps[fieldPaths[result.field] ?? result.field] : undefined;
      if (target) setStep(target);
      return;
    }

    /* A imagem vai depois do salvamento, e não junto: o arquivo mora numa pasta com o id do registro, e na
       criação esse id só existe agora. Falha de imagem não desfaz o item, que já está gravado. */
    const image = await saveImage(result.id);
    setSaving(false);

    if (image) {
      toast({ title: "Item salvo, imagem não", description: image, tone: "warning" });
      onSaved();
      return;
    }

    toast({
      title: editing ? (service ? "Serviço atualizado" : "Produto atualizado") : service ? "Serviço criado" : "Produto criado",
      description: `${values.name.trim()} já está em ${copy.plural.toLowerCase()}.`,
      tone: "success",
    });
    onSaved();
  };

  const errorField = error?.field ? (fieldPaths[error.field] ?? error.field) : undefined;
  const errorOf = (field: keyof Values) => (errorField === field ? error?.message : undefined);
  const known = errorField !== undefined && errorField in values;

  // A cor da arte sai do nome, e não de uma escolha: a identidade deriva pelo mesmo caminho do servidor, então
  // o que aparece enquanto se digita é o que fica gravado. Item que já tem matiz mantém o dele.
  const art = { id: item?.id ?? "novo", name: values.name || "Item", imageUrl, hue: item?.hue ?? catalogHueFor(values.name) };

  /* A identidade vestida com o rascunho, no lugar da prévia ao lado: o preço na pílula verde, a margem sobre o
     custo no tom da saúde, e as condições que o orçamento vai ler (prazo e revisões no serviço, estoque no
     produto, garantia e desconto máximo nos dois). */
  const price = Number(values.price || 0);
  const cost = intOrNull(values.cost);
  const margin = cost !== null && price > 0 ? Math.round(((price - cost) / price) * 100) : null;
  const marginTone: BadgeTone = margin === null ? "neutral" : margin >= 40 ? "success" : margin >= 20 ? "warning" : "danger";
  const name = values.name.trim() || (service ? "Nome do serviço" : "Nome do produto");
  const lines = [
    { icon: TagIcon, label: values.category.trim() || "Sem categoria" },
    ...(service ? [] : [{ icon: BarcodeIcon, label: values.sku.trim() ? `Código ${values.sku.trim()}` : "Sem código interno" }]),
    service ? { icon: TimerIcon, label: durationText(values.durationMin, values.durationMax) } : { icon: PackageIcon, label: hasStock ? `${values.stockQuantity || 0} de ${values.stockCapacity || 0} em estoque` : "Sob demanda" },
    { icon: ShieldCheckIcon, label: values.supportDays === "" ? "Sem garantia informada" : `Garantia de ${values.supportDays} dias` },
    { icon: PercentIcon, label: `Desconto até ${values.maxDiscount || 0}%` },
  ];

  const itemSegment = (
    <WindowForm>
      <WindowFormSection title="Imagem">
        <div className={styles.media}>
          <CatalogArtwork item={art} size="lg" />
          <div className={styles.mediaActions}>
            <Button variant="outline" size="sm" radius="md" iconStart={<UploadSimpleIcon />} disabled={saving} onClick={() => fileInput.current?.click()}>
              {imageUrl ? "Trocar imagem" : "Enviar imagem"}
            </Button>
            {imageUrl && (
              <IconButton label="Remover imagem" variant="ghost" size="sm" radius="md" disabled={saving} onClick={() => pickImage(null)}>
                <XIcon />
              </IconButton>
            )}
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className={styles.fileInput}
            aria-label="Enviar imagem do item"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              event.target.value = "";
              pickImage(file);
            }}
          />
        </div>
      </WindowFormSection>

      <WindowFormSection title="Identificação">
        <WindowFormRow>
          <Field label="Categoria" required error={errorOf("category")}>
            <Input type="text" name="category" list={categoriesId} value={values.category} maxLength={catalogLimits.category} placeholder={service ? "Aplicação web, Marketing" : "Chapas, Perfis, Acessórios"} autoComplete="off" disabled={saving} onChange={(event) => set("category", event.target.value)} />
          </Field>
          {service ? (
            <Field label="Código do serviço" error={errorOf("serviceCode")}>
              <Input type="text" name="serviceCode" value={values.serviceCode} maxLength={catalogLimits.serviceCode} placeholder="01.07" autoComplete="off" disabled={saving} onChange={(event) => set("serviceCode", event.target.value)} />
            </Field>
          ) : (
            <Field label="Marca" error={errorOf("brand")}>
              <Input type="text" name="brand" value={values.brand} maxLength={catalogLimits.brand} placeholder="De quem é o produto" autoComplete="off" disabled={saving} onChange={(event) => set("brand", event.target.value)} />
            </Field>
          )}
        </WindowFormRow>
        <datalist id={categoriesId}>
          {categories.map((category) => (
            <option key={category} value={category} />
          ))}
        </datalist>
        <Field label="Nome" required error={errorOf("name")}>
          <Input type="text" name="name" value={values.name} maxLength={catalogLimits.name} placeholder={service ? "Landing page" : "Chapa de gesso 12,5 mm"} required disabled={saving} onChange={(event) => set("name", event.target.value)} />
        </Field>
        <Field label="Descrição" required error={errorOf("description")}>
          <Textarea name="description" value={values.description} rows={3} maxLength={catalogLimits.description} placeholder="O que é e o que a pessoa leva" disabled={saving} onChange={(event) => set("description", event.target.value)} />
        </Field>
        <Field label="Etiquetas" error={errorOf("tags")}>
          <TagPicker catalog={catalogTagCatalog} label="Etiquetas do item" value={values.tags} max={MAX_TAGS} disabled={saving} onChange={(tags) => set("tags", tags)} />
        </Field>
      </WindowFormSection>

      {/* Os códigos que a prateleira e a NF-e pedem (2026-12-10): o interno, o de barras e o NCM. Serviço não tem. */}
      {!service && (
        <WindowFormSection title="Códigos">
          <WindowFormRow columns={3}>
            <Field label="Código interno" error={errorOf("sku")}>
              <Input type="text" name="sku" value={values.sku} maxLength={catalogLimits.sku} placeholder="CH-ST-12" autoComplete="off" disabled={saving} onChange={(event) => set("sku", event.target.value)} />
            </Field>
            <Field label="Código de barras" error={errorOf("barcode")}>
              <Input type="text" name="barcode" value={values.barcode} maxLength={14} inputMode="numeric" placeholder="7891234567895" autoComplete="off" disabled={saving} onChange={digitsOf("barcode")} />
            </Field>
            <Field label="NCM" error={errorOf("ncm")}>
              <Input type="text" name="ncm" value={values.ncm} maxLength={8} inputMode="numeric" placeholder="68091100" autoComplete="off" disabled={saving} onChange={digitsOf("ncm")} />
            </Field>
          </WindowFormRow>
        </WindowFormSection>
      )}
    </WindowForm>
  );

  const priceSegment = (
    <WindowForm>
      <WindowFormSection title="Preço">
        <WindowFormRow>
          <Field label="Preço" required error={errorOf("price")}>
            <Input type="text" name="price" mask="currency" value={values.price} placeholder="0,00" disabled={saving} onChange={digitsOf("price")} />
          </Field>
          <Field label={service ? "Cobrança" : "Unidade"} required error={errorOf("unit")}>
            <Select<CatalogUnit> label={service ? "Como o preço é cobrado" : "Unidade em que o produto é vendido e contado"} options={unitOptionsFor(values.kind)} value={values.unit} disabled={saving} onChange={(unit) => set("unit", unit)} />
          </Field>
        </WindowFormRow>
        <WindowFormRow>
          <Field label="Custo" error={errorOf("cost")}>
            <Input type="text" name="cost" mask="currency" value={values.cost} placeholder="0,00" disabled={saving} onChange={digitsOf("cost")} />
          </Field>
          <Field label="Desconto máximo" error={errorOf("maxDiscount")}>
            <Input type="text" name="maxDiscount" mask="integer" value={values.maxDiscount} placeholder="10" inputMode="numeric" disabled={saving} iconEnd={<FieldAffix data-tone="muted">%</FieldAffix>} onChange={digitsOf("maxDiscount")} />
          </Field>
        </WindowFormRow>
      </WindowFormSection>

      {service ? (
        <WindowFormSection title="Prazo e garantia">
          <WindowFormRow>
            <Field label="Prazo mínimo" error={errorOf("durationMin")}>
              <Input type="text" name="durationMin" mask="integer" value={values.durationMin} placeholder="7" inputMode="numeric" disabled={saving} iconEnd={<FieldAffix data-tone="muted">dias</FieldAffix>} onChange={digitsOf("durationMin")} />
            </Field>
            <Field label="Prazo máximo" error={errorOf("durationMax")}>
              <Input type="text" name="durationMax" mask="integer" value={values.durationMax} placeholder="14" inputMode="numeric" disabled={saving} iconEnd={<FieldAffix data-tone="muted">dias</FieldAffix>} onChange={digitsOf("durationMax")} />
            </Field>
          </WindowFormRow>
          <WindowFormRow>
            <Field label="Revisões inclusas" error={errorOf("revisions")}>
              <Input type="text" name="revisions" mask="integer" value={values.revisions} placeholder="2" inputMode="numeric" disabled={saving} iconEnd={<FieldAffix data-tone="muted">rodadas</FieldAffix>} onChange={digitsOf("revisions")} />
            </Field>
            <Field label="Garantia" error={errorOf("supportDays")}>
              <Input type="text" name="supportDays" mask="integer" value={values.supportDays} placeholder="30" inputMode="numeric" disabled={saving} iconEnd={<FieldAffix data-tone="muted">dias</FieldAffix>} onChange={digitsOf("supportDays")} />
            </Field>
          </WindowFormRow>
        </WindowFormSection>
      ) : (
        <WindowFormSection title="Estoque e garantia">
          <WindowFormRow columns={3}>
            <Field label={stockLocked ? "Saldo, muda no estoque" : "Saldo inicial"} error={errorOf("stockQuantity")}>
              <Input type="text" name="stockQuantity" mask="integer" value={values.stockQuantity} placeholder="48" inputMode="numeric" disabled={saving || stockLocked} onChange={digitsOf("stockQuantity")} />
            </Field>
            <Field label="Capacidade" error={errorOf("stockCapacity")}>
              <Input type="text" name="stockCapacity" mask="integer" value={values.stockCapacity} placeholder="100" inputMode="numeric" disabled={saving} onChange={digitsOf("stockCapacity")} />
            </Field>
            <Field label="Avisar abaixo de" error={errorOf("stockMinimum")}>
              <Input type="text" name="stockMinimum" mask="integer" value={values.stockMinimum} placeholder="10" inputMode="numeric" disabled={saving} onChange={digitsOf("stockMinimum")} />
            </Field>
          </WindowFormRow>
          <WindowFormRow>
            <Field label="Garantia" error={errorOf("supportDays")}>
              <Input type="text" name="supportDays" mask="integer" value={values.supportDays} placeholder="30" inputMode="numeric" disabled={saving} iconEnd={<FieldAffix data-tone="muted">dias</FieldAffix>} onChange={digitsOf("supportDays")} />
            </Field>
          </WindowFormRow>
        </WindowFormSection>
      )}
    </WindowForm>
  );

  const scopeSegment = (
    <WindowForm>
      <WindowFormSection>
        <Field label="A entrega inclui" error={errorOf("deliverables")}>
          <TagInput value={values.deliverables} placeholder="Layout aprovado em protótipo" max={MAX_LIST_ITEMS} maxLength={catalogLimits.listItem} disabled={saving} onChange={(deliverables) => set("deliverables", deliverables)} />
        </Field>
        <Field label="Pedimos ao cliente" error={errorOf("requirements")}>
          <TagInput value={values.requirements} placeholder="Identidade visual e textos" max={MAX_LIST_ITEMS} maxLength={catalogLimits.listItem} disabled={saving} onChange={(requirements) => set("requirements", requirements)} />
        </Field>
        <Field label="Anotações da equipe" error={errorOf("notes")}>
          <Textarea name="notes" value={values.notes} rows={3} maxLength={catalogLimits.notes} placeholder="O que a equipe precisa lembrar ao orçar este item" disabled={saving} onChange={(event) => set("notes", event.target.value)} />
        </Field>
      </WindowFormSection>

      {/* Ativo é situação, e não dado da ficha: fica no fim, como interruptor, igual ao webhook. */}
      <WindowFormSection title="Situação">
        <Switch checked={values.active} disabled={saving} onChange={(event) => set("active", event.target.checked)}>
          Item ativo
        </Switch>
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow={service ? "Serviço" : "Produto"}
      title={editing ? `Editar ${copy.singular}` : copy.create}
      formRef={form}
      floating={floating}
      onSubmit={(event) => void submit(event)}
      identity={
        <WindowIdentity
          media={<CatalogArtwork item={art} size="md" />}
          title={name}
          pills={
            <WindowPill tone="value" icon={CoinsIcon}>
              {formatMoney(price)} {unitLabels[values.unit]}
            </WindowPill>
          }
          lines={lines}
          badges={
            <>
              <Badge tone={kindTones[values.kind]} size="sm">
                {kindLabels[values.kind]}
              </Badge>
              <Badge tone={values.active ? "success" : "neutral"} size="sm">
                {values.active ? "Ativo" : "Inativo"}
              </Badge>
              {margin !== null && (
                <Badge tone={marginTone} size="sm" title="Margem sobre o preço">
                  {margin}% de margem
                </Badge>
              )}
            </>
          }
        />
      }
      segments={[
        { id: "item", label: service ? "Serviço" : "Produto", icon: service ? TagIcon : PackageIcon, content: itemSegment },
        { id: "price", label: "Preço e condições", icon: CoinsIcon, content: priceSegment },
        { id: "scope", label: "Escopo", icon: ListChecksIcon, content: scopeSegment },
      ]}
      segment={step}
      onSegmentChange={(id) => setStep(id as Step)}
      footer={
        <>
          {error && !known && <WindowFormAlert>{error.message}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving}>
            {saving ? "Salvando" : editing ? "Salvar" : `Criar ${copy.singular}`}
          </Button>
        </>
      }
    />
  );
}

/* O erro chega pelo caminho do campo na ficha ("stock.quantity"); aqui cada campo tem o próprio nome. */
const fieldPaths: Record<string, string> = {
  "duration.min": "durationMin",
  "duration.max": "durationMax",
  "stock.quantity": "stockQuantity",
  "stock.capacity": "stockCapacity",
  "stock.minimum": "stockMinimum",
};
