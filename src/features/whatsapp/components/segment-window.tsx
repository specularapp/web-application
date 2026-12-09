"use client";

import { CheckIcon, FunnelIcon, InfoIcon, TrashIcon, UsersThreeIcon } from "@/components/ui/icon";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TagPicker } from "@/components/ui/tag-picker";
import { Text } from "@/components/ui/text";
import { clientTagCatalog } from "@/features/clients/tags";
import { callAction } from "@/lib/action";
import { deleteSegmentAction, previewSegmentAction, saveSegmentAction } from "../actions";
import { emptyRules, type SegmentContact, type SegmentRules, type WhatsappSegment } from "../types";
import styles from "./whatsapp.module.css";

type Step = "segment" | "rules" | "contacts";

const sourceOptions = [
  { value: "clients" as const, label: "Clientes" },
  { value: "conversations" as const, label: "Conversas" },
  { value: "both" as const, label: "Os dois" },
];
const kindOptions = [
  { value: "customer" as const, label: "Clientes" },
  { value: "both" as const, label: "Cliente e fornecedor" },
  { value: "supplier" as const, label: "Fornecedores" },
];
const statusOptions = [
  { value: "aberta" as const, label: "Abertas" },
  { value: "aguardando" as const, label: "Aguardando" },
  { value: "resolvida" as const, label: "Resolvidas" },
];
const ANY = 0;
const dayOptions = [ANY, 7, 30, 90, 180, 365].map((days) => ({ value: days, label: days === ANY ? "Qualquer tempo" : `Nos últimos ${days} dias` }));

const toggle = <T,>(list: T[], value: T, on: boolean) => (on ? [...new Set([...list, value])] : list.filter((entry) => entry !== value));

/**
 * Um segmento do WhatsApp (2026-12-09), na janela em segmentos da casa. **Segmento** é o nome; **Regras** dizem de onde
 * vêm os contatos (os clientes da base com telefone, as conversas do WhatsApp, ou os dois) e os filtros de cada fonte;
 * **Contatos** mostra quantos a regra escolhe agora e os primeiros nomes, recontados a cada mudança. O segmento guarda
 * a regra, e não a lista: quem entra na base depois entra no segmento.
 */
export function SegmentWindow({ segment, onClose }: { segment: WhatsappSegment | null; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState<Step>("segment");
  const [name, setName] = useState(segment?.name ?? "");
  const [description, setDescription] = useState(segment?.description ?? "");
  const [rules, setRules] = useState<SegmentRules>(segment?.rules ?? emptyRules());
  const [preview, setPreview] = useState<{ count: number; sample: SegmentContact[] } | null>(null);
  const [saving, setSaving] = useState<"save" | "delete" | null>(null);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const busy = saving !== null;

  /* A contagem segue a regra com um respiro, para não perguntar ao servidor a cada letra da cidade. */
  useEffect(() => {
    const timer = window.setTimeout(async () => {
      const result = await callAction(previewSegmentAction({ rules }));
      if (result.ok) setPreview(result.data);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [rules]);

  const set = <K extends keyof SegmentRules>(key: K, value: SegmentRules[K]) => setRules((current) => ({ ...current, [key]: value }));

  const save = async () => {
    if (busy) return;
    setSaving("save");
    setError(null);
    const result = await callAction(saveSegmentAction({ id: segment?.id ?? null, name, description, rules }));
    setSaving(null);
    if (!result.ok) {
      setError({ message: result.error, field: result.field });
      if (result.field === "name" || result.field === "description") setStep("segment");
      return;
    }
    toast({ title: segment ? "Segmento salvo" : "Segmento criado", description: preview ? `${preview.count} contatos agora.` : name, tone: "success" });
    onClose();
    router.refresh();
  };

  const remove = async () => {
    if (!segment || busy) return;
    setSaving("delete");
    const result = await callAction(deleteSegmentAction({ id: segment.id }));
    setSaving(null);
    if (!result.ok) return setError({ message: result.error });
    toast({ title: "Segmento apagado", description: segment.name, tone: "success" });
    onClose();
    router.refresh();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void save();
  };
  const close = () => {
    if (!busy) onClose();
  };
  const floating: FloatingActions = {
    primary: { label: saving === "save" ? "Salvando" : "Salvar segmento", icon: <CheckIcon weight="bold" />, loading: saving === "save", onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };
  const errorOf = (field: string) => (error?.field === field ? error.message : undefined);
  const usesClients = rules.source !== "conversations";
  const usesConversations = rules.source !== "clients";

  const segmentStep = (
    <WindowForm>
      <WindowFormSection>
        <Field label="Nome" required revealError error={errorOf("name")}>
          <Input type="text" value={name} maxLength={80} placeholder="Clientes ativos de São Paulo" disabled={busy} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="Descrição" revealError error={errorOf("description")}>
          <Input type="text" value={description} maxLength={300} placeholder="Para que serve este segmento" disabled={busy} onChange={(event) => setDescription(event.target.value)} />
        </Field>
      </WindowFormSection>
    </WindowForm>
  );

  const rulesStep = (
    <WindowForm>
      <WindowFormSection title="De onde vêm os contatos">
        <SegmentedControl<SegmentRules["source"]> label="Fonte dos contatos" options={sourceOptions} value={rules.source} onChange={(source) => set("source", source)} />
      </WindowFormSection>
      {usesClients && (
        <WindowFormSection title="Clientes da base">
          <div className={styles.checks} role="group" aria-label="Tipo de relação">
            {kindOptions.map((option) => (
              <Checkbox key={option.value} checked={rules.kinds.includes(option.value)} disabled={busy} onChange={(event) => set("kinds", toggle(rules.kinds, option.value, event.target.checked))}>
                {option.label}
              </Checkbox>
            ))}
          </div>
          <Field label="Com alguma destas etiquetas">
            <TagPicker catalog={clientTagCatalog} label="Etiquetas dos clientes do segmento" value={rules.tags} max={20} disabled={busy} onChange={(next) => set("tags", next)} />
          </Field>
          <Field label="Cidade contém">
            <Input type="text" value={rules.city} maxLength={80} placeholder="Qualquer cidade" disabled={busy} onChange={(event) => set("city", event.target.value)} />
          </Field>
          <Switch checked={rules.activeOnly} disabled={busy} onChange={(event) => set("activeOnly", event.target.checked)}>
            Só clientes ativos
          </Switch>
          <Switch checked={rules.favoritesOnly} disabled={busy} onChange={(event) => set("favoritesOnly", event.target.checked)}>
            Só favoritos
          </Switch>
        </WindowFormSection>
      )}
      {usesConversations && (
        <WindowFormSection title="Conversas do WhatsApp">
          <div className={styles.checks} role="group" aria-label="Situação da conversa">
            {statusOptions.map((option) => (
              <Checkbox key={option.value} checked={rules.statuses.includes(option.value)} disabled={busy} onChange={(event) => set("statuses", toggle(rules.statuses, option.value, event.target.checked))}>
                {option.label}
              </Checkbox>
            ))}
          </div>
          <Field label="Último contato">
            <Select<number> label="Último contato" options={dayOptions} value={rules.lastContactDays ?? ANY} disabled={busy} onChange={(days) => set("lastContactDays", days === ANY ? null : days)} />
          </Field>
        </WindowFormSection>
      )}
    </WindowForm>
  );

  const contactsStep = (
    <WindowForm>
      <WindowFormSection title={preview ? `${preview.count} ${preview.count === 1 ? "contato" : "contatos"} agora` : "Contando"}>
        {preview && preview.sample.length === 0 ? (
          <Text as="p" variant="footnote" tone="tertiary">
            Ninguém com telefone bate com essas regras.
          </Text>
        ) : (
          <ul className={styles.list}>
            {(preview?.sample ?? []).map((contact) => (
              <li key={contact.phone} className={styles.row}>
                <span className={styles.rowMain}>
                  <Text as="span" variant="subheadline" weight="medium" truncate>
                    {contact.name}
                  </Text>
                  <Text as="span" variant="caption1" tone="tertiary">
                    +{contact.phone}
                    {contact.company ? `, ${contact.company}` : ""}
                  </Text>
                </span>
                <Avatar name={contact.name} size="xs" />
              </li>
            ))}
          </ul>
        )}
        {preview && preview.count > preview.sample.length && (
          <Text as="p" variant="caption1" tone="tertiary">
            E mais {preview.count - preview.sample.length}.
          </Text>
        )}
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={busy}
      eyebrow="Segmento do WhatsApp"
      title={segment ? segment.name : "Novo segmento"}
      formRef={form}
      floating={floating}
      onSubmit={submit}
      segment={step}
      onSegmentChange={(id) => setStep(id as Step)}
      identity={
        <WindowIdentity
          media={<UsersThreeIcon aria-hidden="true" />}
          title={name || "Segmento sem nome"}
          pills={<WindowPill tone="value">{preview ? `${preview.count} contatos` : "Contando"}</WindowPill>}
          lines={[{ icon: FunnelIcon, label: rules.source === "clients" ? "Clientes da base" : rules.source === "conversations" ? "Conversas do WhatsApp" : "Clientes e conversas" }]}
        />
      }
      segments={[
        { id: "segment", label: "Segmento", icon: InfoIcon, content: segmentStep },
        { id: "rules", label: "Regras", icon: FunnelIcon, content: rulesStep },
        { id: "contacts", label: "Contatos", icon: UsersThreeIcon, count: preview?.count, content: contactsStep },
      ]}
      actions={segment ? [{ label: saving === "delete" ? "Apagando" : "Apagar segmento", icon: TrashIcon, tone: "danger", disabled: busy, onClick: () => void remove() }] : undefined}
      footer={
        <>
          {error && error.field !== "name" && error.field !== "description" && <WindowFormAlert>{error.message}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={busy} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving === "save"} disabled={busy || name.trim().length < 2}>
            Salvar segmento
          </Button>
        </>
      }
    />
  );
}
