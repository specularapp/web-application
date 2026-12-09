"use client";

import { ChatTextIcon, CheckIcon, DeviceMobileIcon, InfoIcon, ListBulletsIcon, MegaphoneIcon, UsersThreeIcon } from "@/components/ui/icon";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Text } from "@/components/ui/text";
import { callAction } from "@/lib/action";
import { broadcastRecipientsAction, createBroadcastAction } from "../actions";
import { variableCount, variableSourceLabels, variableValue, type BroadcastRecipient, type BroadcastVariable, type VariableSource, type WhatsappBroadcast, type WhatsappModuleData } from "../types";
import { WhatsappPreview } from "./whatsapp-preview";
import styles from "./whatsapp.module.css";

type Step = "broadcast" | "variables" | "preview";

const sourceOptions = (Object.keys(variableSourceLabels) as VariableSource[]).map((value) => ({ value, label: variableSourceLabels[value] }));
const SAMPLE = { name: "Maria Souza", company: "Construtora Exemplo" };

/**
 * A transmissão nova (2026-12-09): um modelo aprovado para um segmento, na janela em segmentos da casa.
 * **Transmissão** é o nome, o modelo e o segmento (com quantos contatos ele tem agora); **Variáveis** diz o que entra em
 * cada {{n}}: o nome, o primeiro nome, a empresa ou um texto fixo, com o balão mostrando como chega para um contato de
 * exemplo. Ao disparar, os destinatários ficam congelados e os envios saem em seguida.
 */
export type BroadcastDraft = { templateId?: string; segmentId?: string; name?: string; variables?: BroadcastVariable[] };

const blankVariables = (count: number): BroadcastVariable[] => Array.from({ length: count }, (_, index) => ({ source: index === 0 ? "firstName" : "fixed", value: "" }));

export function NewBroadcastWindow({ data, draft = {}, onClose }: { data: WhatsappModuleData; draft?: BroadcastDraft; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const approved = data.templates.filter((template) => template.status === "approved");
  const [step, setStep] = useState<Step>("broadcast");
  const startTemplate = approved.find((candidate) => candidate.id === draft.templateId) ?? approved[0];
  const [name, setName] = useState(draft.name ?? "");
  const [templateId, setTemplateId] = useState(startTemplate?.id ?? "");
  const [segmentId, setSegmentId] = useState(data.segments.find((candidate) => candidate.id === draft.segmentId)?.id ?? data.segments[0]?.id ?? "");
  const [variables, setVariables] = useState<BroadcastVariable[]>(() => (draft.variables && draft.variables.length === variableCount(startTemplate?.body ?? "") ? draft.variables : blankVariables(variableCount(startTemplate?.body ?? ""))));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  const template = approved.find((candidate) => candidate.id === templateId) ?? null;
  const segment = data.segments.find((candidate) => candidate.id === segmentId) ?? null;

  const chooseTemplate = (id: string) => {
    setTemplateId(id);
    const next = approved.find((candidate) => candidate.id === id);
    setVariables(blankVariables(variableCount(next?.body ?? "")));
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await callAction(createBroadcastAction({ name, templateId, segmentId, variables }));
    setSaving(false);
    if (!result.ok) {
      setError({ message: result.error, field: result.field });
      if (result.field?.startsWith("variables")) setStep("variables");
      return;
    }
    toast({ title: "Transmissão disparada", description: `${result.data.total} ${result.data.total === 1 ? "contato" : "contatos"} na fila. O andamento aparece na lista.`, tone: "success" });
    onClose();
    router.refresh();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void save();
  };
  const close = () => {
    if (!saving) onClose();
  };
  const ready = Boolean(template && segment && name.trim().length >= 2 && data.connected && variables.every((variable) => variable.source !== "fixed" || variable.value.trim()));
  const floating: FloatingActions = {
    primary: { label: saving ? "Disparando" : "Disparar", icon: <MegaphoneIcon weight="bold" />, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };
  const errorOf = (field: string) => (error?.field === field ? error.message : undefined);

  const broadcastStep = (
    <WindowForm>
      <WindowFormSection>
        <Field label="Nome" required revealError error={errorOf("name")}>
          <Input type="text" value={name} maxLength={120} placeholder="Promoção de dezembro" disabled={saving} onChange={(event) => setName(event.target.value)} />
        </Field>
        <WindowFormRow>
          <Field label="Modelo aprovado" required revealError error={errorOf("templateId")}>
            <Select<string> label="Modelo" options={approved.map((candidate) => ({ value: candidate.id, label: candidate.name, caption: candidate.body.slice(0, 60) }))} value={templateId || undefined} placeholder="Nenhum modelo aprovado" emptyLabel="Nenhum modelo aprovado ainda" disabled={saving} onChange={chooseTemplate} />
          </Field>
          <Field label="Segmento" required revealError error={errorOf("segmentId")}>
            <Select<string> label="Segmento" options={data.segments.map((candidate) => ({ value: candidate.id, label: candidate.name, caption: `${candidate.count} contatos` }))} value={segmentId || undefined} placeholder="Nenhum segmento" emptyLabel="Crie um segmento antes" disabled={saving} onChange={setSegmentId} />
          </Field>
        </WindowFormRow>
        {approved.length === 0 && <WindowFormAlert>Transmissão só sai por modelo aprovado pela Meta. Crie um modelo e sincronize para trazer a aprovação.</WindowFormAlert>}
      </WindowFormSection>
    </WindowForm>
  );

  const variablesStep = (
    <WindowForm>
      <WindowFormSection>
        {variables.length === 0 ? (
          <Text as="p" variant="footnote" tone="tertiary">
            Este modelo não tem variáveis: todo mundo recebe o mesmo texto.
          </Text>
        ) : (
          variables.map((variable, index) => (
            <WindowFormRow key={index}>
              <Field label={`{{${index + 1}}}`}>
                <Select<VariableSource> label={`O que entra em {{${index + 1}}}`} options={sourceOptions} value={variable.source} disabled={saving} onChange={(source) => setVariables((current) => current.map((entry, position) => (position === index ? { ...entry, source } : entry)))} />
              </Field>
              {variable.source === "fixed" ? (
                <Field label="Texto" required>
                  <Input type="text" value={variable.value} maxLength={200} placeholder="O mesmo para todos" disabled={saving} onChange={(event) => setVariables((current) => current.map((entry, position) => (position === index ? { ...entry, value: event.target.value } : entry)))} />
                </Field>
              ) : (
                <Field label="Exemplo">
                  <Input type="text" value={variableValue(variable, SAMPLE)} readOnly disabled />
                </Field>
              )}
            </WindowFormRow>
          ))
        )}
      </WindowFormSection>
    </WindowForm>
  );

  const previewStep = (
    <div className={styles.preview}>
      {template ? (
        <WhatsappPreview sender={data.sender} message={template} values={variables.map((variable) => variableValue(variable, SAMPLE))} />
      ) : (
        <Text as="p" variant="footnote" tone="tertiary">
          Escolha um modelo aprovado para ver como chega.
        </Text>
      )}
    </div>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow="Transmissão do WhatsApp"
      title="Nova transmissão"
      formRef={form}
      floating={floating}
      onSubmit={submit}
      segment={step}
      onSegmentChange={(id) => setStep(id as Step)}
      identity={
        <WindowIdentity
          media={<MegaphoneIcon aria-hidden="true" />}
          title={name || "Transmissão sem nome"}
          pills={<WindowPill tone="value">{segment ? `${segment.count} contatos` : "Sem segmento"}</WindowPill>}
          lines={[
            { icon: ChatTextIcon, label: template?.name ?? "Escolha o modelo" },
            { icon: UsersThreeIcon, label: segment?.name ?? "Escolha o segmento" },
          ]}
        />
      }
      segments={[
        { id: "broadcast", label: "Transmissão", icon: InfoIcon, content: broadcastStep },
        { id: "variables", label: "Variáveis", icon: ListBulletsIcon, count: variables.length || undefined, content: variablesStep },
        { id: "preview", label: "Como chega", icon: DeviceMobileIcon, content: previewStep },
      ]}
      footer={
        <>
          {error && error.field !== "name" && <WindowFormAlert>{error.message}</WindowFormAlert>}
          {!data.connected && !error && <WindowFormAlert>Conecte o WhatsApp em Configurações, Canais para disparar.</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving} disabled={!ready || saving}>
            {saving ? "Disparando" : `Disparar para ${segment?.count ?? 0}`}
          </Button>
        </>
      }
    />
  );
}

const recipientLook: Record<BroadcastRecipient["status"], { label: string; tone: "neutral" | "info" | "accent" | "success" | "danger" }> = {
  pending: { label: "Na fila", tone: "neutral" },
  sent: { label: "Enviada", tone: "info" },
  delivered: { label: "Entregue", tone: "accent" },
  read: { label: "Lida", tone: "success" },
  failed: { label: "Não entregue", tone: "danger" },
};

/** A ficha de uma transmissão: os números de agora e cada destinatário com a situação da mensagem dele. */
export function BroadcastWindow({ broadcast, sender, onClose, onRepeat }: { broadcast: WhatsappBroadcast; sender: WhatsappModuleData["sender"]; onClose: () => void; onRepeat: () => void }) {
  const [recipients, setRecipients] = useState<BroadcastRecipient[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void callAction(broadcastRecipientsAction({ id: broadcast.id })).then((result) => {
      if (!alive) return;
      if (result.ok) setRecipients(result.data);
      else setFailure(result.error);
    });
    return () => {
      alive = false;
    };
  }, [broadcast.id]);

  const { stats } = broadcast;
  const summary = (
    <WindowForm>
      <WindowFormSection>
        <div className={styles.stats}>
          {[
            ["Destinatários", stats.total],
            ["Enviadas", stats.sent],
            ["Entregues", stats.delivered],
            ["Lidas", stats.read],
            ["Não entregues", stats.failed],
          ].map(([label, value]) => (
            <span key={label} className={styles.stat}>
              <Text as="span" variant="caption1" tone="tertiary">
                {label}
              </Text>
              <Text as="span" variant="title3" weight="semibold" numeric>
                {value}
              </Text>
            </span>
          ))}
        </div>
      </WindowFormSection>
      <WindowFormSection title="Como chegou">
        <div className={styles.preview}>
          <WhatsappPreview sender={sender} message={{ body: broadcast.templateBody }} values={broadcast.variables.map((variable) => variableValue(variable, SAMPLE))} />
        </div>
      </WindowFormSection>
    </WindowForm>
  );

  const list = (
    <WindowForm>
      <WindowFormSection>
        {failure && <WindowFormAlert>{failure}</WindowFormAlert>}
        {!recipients && !failure && (
          <Text as="p" variant="footnote" tone="tertiary">
            Carregando os destinatários.
          </Text>
        )}
        {recipients && (
          <ul className={styles.list}>
            {recipients.map((recipient) => {
              const look = recipientLook[recipient.status];
              return (
                <li key={recipient.id} className={styles.row}>
                  <span className={styles.rowMain}>
                    <Text as="span" variant="subheadline" weight="medium" truncate>
                      {recipient.name || `+${recipient.phone}`}
                    </Text>
                    <Text as="span" variant="caption1" tone={recipient.error ? "danger" : "tertiary"}>
                      {recipient.error ?? `+${recipient.phone}`}
                    </Text>
                  </span>
                  <Badge tone={look.tone} size="sm">
                    {look.label}
                  </Badge>
                </li>
              );
            })}
          </ul>
        )}
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Transmissão do WhatsApp"
      title={broadcast.number}
      identity={
        <WindowIdentity
          media={<MegaphoneIcon aria-hidden="true" />}
          title={broadcast.name}
          pills={
            <>
              <WindowPill>{broadcast.number}</WindowPill>
              <WindowPill tone="value">{`${stats.total} contatos`}</WindowPill>
            </>
          }
          lines={[
            { icon: ChatTextIcon, label: broadcast.templateName },
            { icon: UsersThreeIcon, label: broadcast.segmentName || "Segmento apagado" },
          ]}
        />
      }
      segments={[
        { id: "summary", label: "Resumo", icon: InfoIcon, content: summary },
        { id: "recipients", label: "Destinatários", icon: UsersThreeIcon, count: stats.total, content: list },
      ]}
      actions={[{ label: "Repetir transmissão", icon: MegaphoneIcon, onClick: onRepeat }]}
    />
  );
}
