"use client";

import { BuildingsIcon, CheckIcon, EnvelopeSimpleIcon, IdentificationCardIcon, MapPinIcon, NotePencilIcon, PhoneIcon, StarIcon, UploadSimpleIcon, XIcon } from "@/components/ui/icon";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { StoredImage } from "@/components/ui/stored-image";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FieldAffix } from "@/components/ui/field-shell";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { TagPicker } from "@/components/ui/tag-picker";
import { Text } from "@/components/ui/text";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/providers/toast-provider";
import { SOURCE_MAX_BYTES } from "@/lib/images/compress";
import { callAction } from "@/lib/action";
import { rounded } from "@/lib/corners";
import { applyPattern, onlyDigits } from "@/lib/masks";
import { removeImage, uploadImage } from "@/features/uploads/upload";
import { saveClientAction } from "../actions";
import { ClientLoadFailure, useFullClient } from "../load-client";
import { clientTagCatalog } from "../tags";
import type { ClientListItem } from "../list-options";
import { clientLimits, MAX_TAGS, type ClientFormInput } from "../schemas";
import type { Client, ClientKind } from "../summary";
import styles from "./client-form-dialog.module.css";
import { siteUrl, siteValue } from "@/lib/utils/site";

/** O que a janela edita: a ficha completa, o item da lista (a ficha vem em seguida) ou `"new"` para criar. Nulo fecha. */
export type ClientEditor = Client | ClientListItem | "new" | null;

/* A ficha completa tem etiquetas; o item da lista, não. */
function isFull(editor: Client | ClientListItem): editor is Client {
  return "tags" in editor;
}

export type ClientFormDialogProps = {
  editor: ClientEditor;
  defaultKind?: ClientKind;
  onClose: () => void;
  /** Depois de salvar com sucesso, além de fechar. */
  onSaved: () => void;
};

/* O formulário guarda texto cru; a ficha guarda tipos. A conversão mora aqui, num lugar só. */
function valuesOf(client?: Client, defaultKind: ClientKind = "customer") {
  return {
    kind: client?.kind ?? defaultKind,
    name: client?.name ?? "",
    company: client?.company ?? "",
    role: client?.role ?? "",
    email: client?.email ?? "",
    phone: client?.phone ?? "",
    website: siteValue(client?.website ?? ""),
    city: client?.city ?? "",
    document: client?.document ?? "",
    creditLimit: client?.creditLimit !== undefined ? String(client.creditLimit) : "",
    about: client?.about ?? "",
    tags: client?.tags ?? [],
    active: client?.active ?? true,
    favorite: client?.favorite ?? false,
  };
}

type Values = ReturnType<typeof valuesOf>;

/**
 * O `https://` que o campo mostra à esquerda e que `siteUrl` soma ao salvar.
 *
 * O teto do campo desconta estes oito caracteres (2026-09-22, na varredura): o `clientLimits.website` vale
 * para o endereço já normalizado, que é o que o zod mede e o banco guarda, e o campo guarda o endereço nu.
 * Sem o desconto, o campo aceitava 120 caracteres e o salvamento devolvia "Endereço longo demais" num campo
 * que aparentava ainda ter folga.
 */
const SITE_PREFIX = "https://";

/* Só o que foi criado aqui é desfeito: o endereço que veio da ficha é de fora. */
function revokeLocal(url: string | null) {
  if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
}

/* Os segmentos da janela, no modelo do adicionar do WhatsApp em configurações (2026-12-08, a pedido: "tudo em
   cadastro, nos adicionar, precisa usar o mesmo modelo"): quem é, como falar com ele e o que só a equipe vê. */
type Step = "identity" | "contact" | "details";

/* Onde mora cada campo: um erro do servidor nele leva a pessoa para o segmento certo. */
const fieldSteps: Record<string, Step> = { kind: "identity", name: "identity", company: "identity", role: "identity", email: "contact", phone: "contact", website: "contact", city: "contact", document: "contact", creditLimit: "contact", about: "details", tags: "details" };

const kindLabels: Record<ClientKind, string> = { customer: "Cliente", supplier: "Fornecedor", both: "Cliente e fornecedor" };
const kindTones: Record<ClientKind, BadgeTone> = { customer: "teal", supplier: "orange", both: "indigo" };

/* A foto ou a logo com os botões ao lado: a imagem escolhida entra na hora, por endereço local. Sem
   imagem, a foto mostra o rosto gerado e a logo mostra a inicial da empresa. */
function ImageField({
  label,
  preview,
  fallback,
  onSelect,
}: {
  label: string;
  preview: string | null;
  fallback: ReactNode;
  onSelect: (file: File | null, message?: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className={styles.image}>
      <span className={styles.imageFrame} {...rounded("lg", { clip: true })}>
        {preview ? <StoredImage src={preview} alt="" fill sizes="3.5rem" className={styles.imagePreview} /> : fallback}
      </span>
      <div className={styles.imageCopy}>
        <Text as="span" variant="footnote" weight="medium" truncate>
          {label}
        </Text>
        <div className={styles.imageActions}>
          <Button variant="outline" size="sm" radius="md" iconStart={<UploadSimpleIcon />} onClick={() => input.current?.click()}>
            {preview ? "Trocar" : "Enviar"}
          </Button>
          {preview && (
            <IconButton label={`Remover ${label.toLowerCase()}`} variant="ghost" size="sm" radius="md" onClick={() => onSelect(null)}>
              <XIcon />
            </IconButton>
          )}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className={styles.fileInput}
        aria-label={`Enviar ${label.toLowerCase()}`}
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          event.target.value = "";
          if (file && file.size > SOURCE_MAX_BYTES) {
            onSelect(null, "A imagem passa de 25 MB. Escolha uma menor.");
            return;
          }
          onSelect(file);
        }}
      />
    </div>
  );
}

/**
 * A ficha do contato para criar e para editar, de cliente e de fornecedor do mesmo jeito, na janela em segmentos da casa
 * (2026-12-08, a pedido: "precisa usar o mesmo modelo que temos para adicionar igual em configuração [...] igual tem do
 * adicionar WhatsApp"), a mesma do detalhe: à esquerda os segmentos (identidade, contato e detalhes), no alto do quadro
 * a identidade do contato vestida com o rascunho, que muda enquanto se digita, e embaixo cancelar e salvar. No celular
 * a coluna vira fila e salvar e sair moram na barra flutuante do menu. O estado é local e o envio é a action, que
 * valida com zod de novo no servidor; erro de campo leva ao segmento do campo, e sucesso avisa e fecha.
 *
 * Cada abertura monta a janela de novo, com a chave do contato: o formulário nasce limpo, sem trazer o texto de quem
 * foi editado antes (2026-09-22, na varredura, o bug era salvar os dados de um na ficha do outro).
 */
export function ClientFormDialog({ editor, defaultKind = "customer", onClose, onSaved }: ClientFormDialogProps) {
  if (editor === null) return null;
  if (editor === "new") return <ClientForm key="novo" defaultKind={defaultKind} onClose={onClose} onSaved={onSaved} />;
  return isFull(editor) ? <ClientForm key={editor.id} client={editor} onClose={onClose} onSaved={onSaved} /> : <ClientLoader key={editor.id} item={editor} onClose={onClose} onSaved={onSaved} />;
}

/* Aberta a partir do cartão, a janela só sabe o que o cartão sabia: mostra o nome no alto e o giro no meio enquanto a
   ficha completa chega, e aí o formulário entra já preenchido. A ficha que não vem tem recado e saída. */
function ClientLoader({ item, onClose, onSaved }: { item: ClientListItem; onClose: () => void; onSaved: () => void }) {
  const { client, error: failed, retry } = useFullClient(item.id);

  if (client) return <ClientForm client={client} onClose={onClose} onSaved={onSaved} />;

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Contato"
      title="Editar contato"
      identity={<WindowIdentity media={<Avatar name={item.name} seed={item.email || item.name} size="md" />} title={item.name} />}
      segments={[
        {
          id: "loading",
          label: "Identidade",
          icon: IdentificationCardIcon,
          content: <div className={styles.loading}>{failed ? <ClientLoadFailure error={failed} onRetry={retry} /> : <Spinner size="md" label={`Carregando a ficha de ${item.name}`} />}</div>,
        },
      ]}
    />
  );
}

function ClientForm({ client, defaultKind = "customer", onClose, onSaved }: { client?: Client; defaultKind?: ClientKind; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [values, setValues] = useState<Values>(() => valuesOf(client, defaultKind));
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<Step>("identity");
  const editing = Boolean(client);
  const form = useRef<HTMLFormElement>(null);

  // No celular salvar e sair moram na barra flutuante do menu, acima da bandeja, e o pé some. O disparo
  // é o mesmo envio do formulário, então a validação e a action valem igual.
  const floating: FloatingActions = {
    primary: { label: saving ? "Salvando" : editing ? "Salvar" : "Criar", loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Cancelar", onClick: onClose },
  };

  // O endereço local da imagem escolhida é desfeito quando outro o substitui ou a janela fecha: o efeito
  // só limpa, sem escrever estado.
  //
  // O **arquivo** fica guardado ao lado do endereço (2026-09-16, correção): até aqui só o `blob:` existia, e
  // ele vive apenas nesta aba, então salvar gravava o cliente e a imagem sumia no recarregamento seguinte.
  // Quem sobe é `uploadImage`, depois do salvamento, porque o caminho no Storage é a pasta do registro e o
  // registro só ganha id ali.
  const [photoUrl, setPhotoUrl] = useState<string | null>(client?.avatarUrl ?? null);
  const [logoUrl, setLogoUrl] = useState<string | null>(client?.companyLogoUrl ?? null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  useEffect(() => () => revokeLocal(photoUrl), [photoUrl]);
  useEffect(() => () => revokeLocal(logoUrl), [logoUrl]);

  const pickImage =
    (setUrl: (url: string | null) => void, setFile: (file: File | null) => void) =>
    (file: File | null, message?: string) => {
      if (message) {
        toast({ title: "Imagem grande demais", description: message, tone: "warning" });
        return;
      }
      setUrl(file ? URL.createObjectURL(file) : null);
      setFile(file);
    };

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (error?.field === key) setError(null);
  };

  /* Sobe o que foi escolhido e tira o que foi removido. Devolve a primeira mensagem de erro, ou nada quando
     tudo deu certo. */
  const saveImages = async (id: string) => {
    const jobs: Promise<{ ok: boolean; error?: string }>[] = [];

    if (photoFile) jobs.push(uploadImage("client-avatar", id, photoFile));
    else if (client?.avatarUrl && !photoUrl) jobs.push(removeImage("client-avatar", id));

    if (logoFile) jobs.push(uploadImage("client-logo", id, logoFile));
    else if (client?.companyLogoUrl && !logoUrl) jobs.push(removeImage("client-logo", id));

    const done = await Promise.all(jobs);
    return done.find((entry) => !entry.ok)?.error;
  };

  const close = () => {
    if (!saving) onClose();
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);

    const input: ClientFormInput = {
      id: client?.id,
      kind: values.kind,
      name: values.name,
      company: values.company,
      role: values.role,
      email: values.email.trim(),
      phone: values.phone,
      website: siteUrl(values.website),
      city: values.city,
      document: onlyDigits(values.document),
      creditLimit: values.creditLimit === "" ? null : Number(values.creditLimit),
      about: values.about,
      tags: values.tags,
      active: values.active,
      favorite: values.favorite,
    };

    const result = await callAction(saveClientAction(input));

    if (!result.ok) {
      setSaving(false);
      setError({ field: result.field, message: result.error });
      /* O erro de campo abre o segmento onde o campo mora, para a pessoa ver o que corrigir. */
      const target = result.field ? fieldSteps[result.field] : undefined;
      if (target) setStep(target);
      return;
    }

    /* As imagens vão depois do salvamento, e não junto: o arquivo mora numa pasta com o id do registro, e na
       criação esse id só existe agora. Falha de imagem não desfaz o cliente, que já está gravado; ela vira
       um aviso, porque o resto do trabalho não se perde por causa de uma foto.

       A guarda é o que tira o botão do "Salvando" (2026-09-22, na varredura): `removeImage` e o
       `attachUploadAction` de `uploadImage` não passam pelo teto de tempo da casa e rejeitam quando o
       transporte cai, e sem tratamento a rejeição deixava o giro para sempre, a janela aberta e a lista sem
       atualizar, com o contato já gravado no banco. */
    let images: string | undefined;
    try {
      images = await saveImages(result.id);
    } catch {
      images = "A imagem não foi enviada. Abra a ficha e tente de novo.";
    }
    setSaving(false);

    if (images) {
      toast({ title: `${values.kind === "supplier" ? "Fornecedor" : "Contato"} salvo, imagem não`, description: images, tone: "warning" });
      onSaved();
      return;
    }

    toast({
      title: editing ? "Contato atualizado" : values.kind === "supplier" ? "Fornecedor criado" : "Cliente criado",
      description: `${values.name.trim()} já está na base.`,
      tone: "success",
      feedback: {
        visual: <Avatar name={values.name.trim()} src={photoUrl ?? logoUrl ?? undefined} seed={seed} size="lg" />,
        confetti: !editing,
      },
    });
    onSaved();
  };

  const errorOf = (field: keyof Values) => (error?.field === field ? error.message : undefined);
  const seed = values.email || values.name || "cliente";
  const companyInitial = values.company.trim().charAt(0).toUpperCase();
  const supplier = values.kind === "supplier";
  const title = editing ? "Editar contato" : supplier ? "Novo fornecedor" : "Novo cliente";
  const name = values.name.trim() || (supplier ? "Nome do fornecedor" : "Nome do cliente");
  const company = [values.company.trim(), values.role.trim()].filter(Boolean).join(", ");

  const identity = (
    <WindowForm>
      <WindowFormSection>
        <Field label="Relação com a empresa" required error={errorOf("kind")}>
          <Select<ClientKind>
            label="Tipo de contato"
            value={values.kind}
            options={[
              { value: "customer", label: "Cliente", caption: "Compra produtos ou serviços" },
              { value: "supplier", label: "Fornecedor", caption: "Origina despesas e pagamentos" },
              { value: "both", label: "Cliente e fornecedor", caption: "Atua nos dois lados" },
            ]}
            disabled={saving}
            onChange={(kind) => set("kind", kind)}
          />
        </Field>
      </WindowFormSection>

      <WindowFormSection title="Imagens">
        <div className={styles.images}>
          <ImageField label="Foto" preview={photoUrl} fallback={<Avatar name={values.name || "Cliente"} seed={seed} size="lg" className={styles.avatar} />} onSelect={pickImage(setPhotoUrl, setPhotoFile)} />
          <ImageField
            label="Logo"
            preview={logoUrl}
            fallback={
              <span className={styles.initial} aria-hidden="true">
                {companyInitial || <BuildingsIcon />}
              </span>
            }
            onSelect={pickImage(setLogoUrl, setLogoFile)}
          />
        </div>
      </WindowFormSection>

      <WindowFormSection title="Quem é">
        <Field label="Nome" required error={errorOf("name")}>
          <Input type="text" name="name" value={values.name} maxLength={clientLimits.name} placeholder="Nome completo" autoComplete="name" required disabled={saving} onChange={(event) => set("name", event.target.value)} />
        </Field>
        <WindowFormRow>
          <Field label="Empresa" error={errorOf("company")}>
            <Input type="text" name="company" value={values.company} maxLength={clientLimits.company} placeholder="Onde trabalha" autoComplete="organization" disabled={saving} onChange={(event) => set("company", event.target.value)} />
          </Field>
          <Field label="Área" error={errorOf("role")}>
            <Input type="text" name="role" value={values.role} maxLength={clientLimits.role} placeholder="O que a empresa faz" disabled={saving} onChange={(event) => set("role", event.target.value)} />
          </Field>
        </WindowFormRow>
      </WindowFormSection>
    </WindowForm>
  );

  const contact = (
    <WindowForm>
      <WindowFormSection title="Contato">
        <WindowFormRow>
          <Field label="E-mail" error={errorOf("email")}>
            <Input type="email" name="email" value={values.email} maxLength={clientLimits.email} placeholder="pessoa@empresa.com.br" autoComplete="email" inputMode="email" disabled={saving} onChange={(event) => set("email", event.target.value)} />
          </Field>
          <Field label="Telefone" error={errorOf("phone")}>
            <Input type="tel" name="phone" mask="phone" value={values.phone} placeholder="(11) 99999-9999" autoComplete="tel-national" disabled={saving} onChange={(event) => set("phone", onlyDigits(event.target.value))} />
          </Field>
        </WindowFormRow>
      </WindowFormSection>

      <WindowFormSection title="Endereço">
        <WindowFormRow>
          <Field label="Site" error={errorOf("website")}>
            <Input
              type="text"
              name="website"
              value={values.website}
              maxLength={clientLimits.website - SITE_PREFIX.length}
              placeholder="empresa.com.br"
              autoComplete="url"
              inputMode="url"
              spellCheck={false}
              disabled={saving}
              iconStart={<FieldAffix data-tone="muted">{SITE_PREFIX}</FieldAffix>}
              onChange={(event) => set("website", siteValue(event.target.value))}
            />
          </Field>
          <Field label="Cidade" error={errorOf("city")}>
            <Input type="text" name="city" value={values.city} maxLength={clientLimits.city} placeholder="São Paulo, SP" autoComplete="address-level2" disabled={saving} onChange={(event) => set("city", event.target.value)} />
          </Field>
        </WindowFormRow>
      </WindowFormSection>

      {/* O que a nota fiscal leva do cliente e o limite que o pedido confere antes de vender a prazo (2026-12-09). */}
      <WindowFormSection title="Fiscal e crédito">
        <WindowFormRow>
          <Field label="CPF ou CNPJ" error={errorOf("document")}>
            <Input type="text" name="document" mask="document" inputMode="numeric" value={values.document} placeholder="000.000.000-00" disabled={saving} onChange={(event) => set("document", onlyDigits(event.target.value))} />
          </Field>
          <Field label="Limite de crédito" error={errorOf("creditLimit")}>
            <Input type="text" name="creditLimit" mask="currency" inputMode="numeric" value={values.creditLimit} placeholder="Sem limite" disabled={saving} onChange={(event) => set("creditLimit", onlyDigits(event.target.value))} />
          </Field>
        </WindowFormRow>
      </WindowFormSection>
    </WindowForm>
  );

  const details = (
    <WindowForm>
      <WindowFormSection>
        <Field label="Anotações" error={errorOf("about")}>
          <Textarea name="about" value={values.about} rows={3} maxLength={clientLimits.about} placeholder="Como chegou, o que pediu, como prefere ser atendido" disabled={saving} onChange={(event) => set("about", event.target.value)} />
        </Field>
        <Field label="Etiquetas" error={errorOf("tags")}>
          <TagPicker catalog={clientTagCatalog} label="Etiquetas do contato" value={values.tags} max={MAX_TAGS} disabled={saving} onChange={(tags) => set("tags", tags)} />
        </Field>
      </WindowFormSection>

      {/* Ativo e favorito são situação, e não dado da ficha: ficam no fim, como interruptores, igual ao webhook. */}
      <WindowFormSection title="Situação">
        <Switch checked={values.active} disabled={saving} onChange={(event) => set("active", event.target.checked)}>
          Contato ativo
        </Switch>
        <Switch checked={values.favorite} disabled={saving} onChange={(event) => set("favorite", event.target.checked)}>
          Favorito
        </Switch>
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow={supplier ? "Fornecedor" : "Cliente"}
      title={title}
      formRef={form}
      floating={floating}
      onSubmit={(event) => void submit(event)}
      identity={
        <WindowIdentity
          media={<Avatar name={name} src={photoUrl ?? undefined} seed={seed} size="md" />}
          title={name}
          lines={[
            { icon: BuildingsIcon, label: company || "Empresa e área" },
            { icon: EnvelopeSimpleIcon, label: values.email.trim() || "Sem e-mail" },
            { icon: PhoneIcon, label: values.phone ? applyPattern("phone", values.phone) : "Sem telefone" },
            { icon: MapPinIcon, label: values.city.trim() || "Sem cidade" },
          ]}
          badges={
            <>
              <Badge tone={kindTones[values.kind]} size="sm">
                {kindLabels[values.kind]}
              </Badge>
              <Badge tone={values.active ? "success" : "neutral"} size="sm">
                {values.active ? "Ativo" : "Inativo"}
              </Badge>
              {values.favorite && (
                <Badge tone="warning" size="sm" icon={<StarIcon weight="fill" />}>
                  Favorito
                </Badge>
              )}
            </>
          }
        />
      }
      segments={[
        { id: "identity", label: "Identidade", icon: IdentificationCardIcon, content: identity },
        { id: "contact", label: "Contato", icon: PhoneIcon, content: contact },
        { id: "details", label: "Detalhes", icon: NotePencilIcon, content: details },
      ]}
      segment={step}
      onSegmentChange={(id) => setStep(id as Step)}
      footer={
        <>
          {error && !error.field && <WindowFormAlert>{error.message}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving}>
            {saving ? "Salvando" : editing ? "Salvar" : supplier ? "Criar fornecedor" : "Criar cliente"}
          </Button>
        </>
      }
    />
  );
}
