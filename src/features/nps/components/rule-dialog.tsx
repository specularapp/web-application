"use client";

import { CheckIcon, ClipboardTextIcon, ClockIcon, EnvelopeSimpleIcon, LightningIcon, WhatsappLogoIcon } from "@/components/ui/icon";
import { useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTableStatus } from "@/components/ui/data-table";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { eventLabels, serviceLabels, services } from "../labels";
import type { DispatchEvent, DispatchRule, Survey } from "../types";
import type { MockSender } from "@/components/ui/message-mockup";
import { RuleMessage, ruleSentence } from "./rule-message";
import styles from "./dispatch.module.css";
import { Segmented } from "./segmented";

const delays = [
  { value: 1, label: "1 hora depois" },
  { value: 6, label: "6 horas depois" },
  { value: 24, label: "1 dia depois" },
  { value: 48, label: "2 dias depois" },
  { value: 72, label: "3 dias depois" },
  { value: 168, label: "7 dias depois" },
  { value: 720, label: "30 dias depois" },
  { value: 2160, label: "90 dias depois" },
];

const reminders = [
  { value: 0, label: "Sem lembrete" },
  { value: 24, label: "Depois de 1 dia sem resposta" },
  { value: 48, label: "Depois de 2 dias sem resposta" },
  { value: 72, label: "Depois de 3 dias sem resposta" },
  { value: 96, label: "Depois de 4 dias sem resposta" },
];

const cooldowns = [30, 60, 90, 120, 180].map((days) => ({ value: days, label: `${days} dias` }));
const hours = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, "0")}:00`).map((value) => ({ value, label: value }));

export function blankRule(surveys: Survey[], index: number): DispatchRule {
  return {
    id: `d-nova-${index}`,
    name: "",
    active: true,
    surveyId: surveys.find((survey) => survey.status === "active")?.id ?? surveys[0]?.id ?? "",
    services: ["site", "app", "branding", "ecommerce"],
    event: "projectDone",
    delayHours: 48,
    channel: "email",
    message: "Como foi o {projeto}? Sua opinião leva um minuto",
    reminderHours: 72,
    quietFrom: "21:00",
    quietTo: "08:00",
    cooldownDays: 90,
  };
}

type Step = "rule" | "message" | "limits";

/** O problema que impede salvar a regra, dito em uma frase, e o segmento onde ele se resolve. */
function ruleProblem(rule: DispatchRule): { message: string; step: Step } | null {
  if (rule.name.trim().length < 3) return { message: "Dê um nome de pelo menos 3 letras à regra.", step: "rule" };
  if (!rule.surveyId) return { message: "Escolha a pesquisa que a regra envia.", step: "rule" };
  if (rule.services.length === 0) return { message: "Escolha pelo menos um tipo de projeto.", step: "limits" };
  if (rule.message.trim().length < 6) return { message: rule.channel === "email" ? "Escreva o assunto do e-mail." : "Escreva a mensagem do WhatsApp.", step: "message" };
  return null;
}

/**
 * A regra de disparo na janela em segmentos (2026-12-08, a pedido: "precisa usar o mesmo modelo que temos para adicionar
 * [...] igual tem do adicionar WhatsApp"), a mesma do detalhe da regra: a **regra** (o nome, a pesquisa, quando dispara,
 * a espera e o lembrete), a **mensagem** (o canal, o texto e a mensagem como chega ao cliente, que antes era a prévia
 * ao lado) e os **limites** (o silêncio, o intervalo entre perguntas, os tipos de projeto e se a regra está ligada). A
 * identidade no alto diz a regra em uma frase, vestida com o rascunho.
 */
export function RuleDialog({ open, rule: initial, surveys, sender, onClose, onSave }: { open: boolean; rule: DispatchRule; surveys: Survey[]; sender: MockSender; onClose: () => void; onSave: (rule: DispatchRule) => Promise<string | undefined> }) {
  const [rule, setRule] = useState(initial);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [step, setStep] = useState<Step>("rule");
  const form = useRef<HTMLFormElement>(null);
  const set = <K extends keyof DispatchRule>(key: K, value: DispatchRule[K]) => {
    setError("");
    setRule((current) => ({ ...current, [key]: value }));
  };
  const usable = surveys.filter((survey) => survey.status !== "archived");
  const editing = Boolean(initial.name);
  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    const problem = ruleProblem(rule);
    if (problem) {
      setError(problem.message);
      setStep(problem.step);
      return;
    }
    setPending(true);
    const failure = await onSave(rule);
    setPending(false);
    if (failure) setError(failure);
  };

  // No celular salvar e sair moram na barra flutuante do menu, e o pé da janela some.
  const floating: FloatingActions = {
    primary: { label: editing ? "Salvar regra" : "Criar regra", loading: pending, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Cancelar", onClick: onClose },
  };

  const nameError = error && rule.name.trim().length < 3 ? error : undefined;
  const survey = surveys.find((entry) => entry.id === rule.surveyId);

  const ruleSegment = (
    <WindowForm>
      <WindowFormSection>
        <Field label="Nome da regra" required error={nameError} revealError={Boolean(error)}>
          <Input value={rule.name} maxLength={60} placeholder="Pós-entrega por e-mail" onChange={(event) => set("name", event.target.value)} />
        </Field>
        <WindowFormRow>
          <Field label="Pesquisa">
            <Select label="Pesquisa" value={rule.surveyId} options={usable.map((entry) => ({ value: entry.id, label: entry.name }))} onChange={(surveyId) => set("surveyId", surveyId)} />
          </Field>
          <Field label="Quando acontece">
            <Select<DispatchEvent> label="Quando acontece" value={rule.event} options={(Object.keys(eventLabels) as DispatchEvent[]).map((event) => ({ value: event, label: eventLabels[event].label }))} onChange={(event) => set("event", event)} />
          </Field>
        </WindowFormRow>
        <WindowFormRow>
          <Field label="Envia">
            <Select<number> label="Envia" value={rule.delayHours} options={delays} onChange={(delayHours) => set("delayHours", delayHours)} />
          </Field>
          <Field label="Lembrete">
            <Select<number> label="Lembrete" value={rule.reminderHours ?? 0} options={reminders} onChange={(value) => set("reminderHours", value === 0 ? null : value)} />
          </Field>
        </WindowFormRow>
      </WindowFormSection>
    </WindowForm>
  );

  const messageSegment = (
    <WindowForm>
      <WindowFormSection>
        <div className={styles.channelRow}>
          <Text as="span" variant="footnote" weight="medium">
            Canal
          </Text>
          <Segmented
            as="radio"
            label="Canal"
            value={rule.channel}
            onChange={(channel) => set("channel", channel)}
            options={[
              { value: "email", label: "E-mail", icon: <EnvelopeSimpleIcon aria-hidden="true" /> },
              { value: "whatsapp", label: "WhatsApp", icon: <WhatsappLogoIcon aria-hidden="true" /> },
            ]}
          />
        </div>
        <Field label={rule.channel === "email" ? "Assunto do e-mail" : "Mensagem"} required>
          <Input value={rule.message} maxLength={160} onChange={(event) => set("message", event.target.value)} />
        </Field>
        <Text variant="caption1" tone="secondary">
          Use {"{nome}"} para o primeiro nome do cliente e {"{projeto}"} para o nome do projeto.
        </Text>
      </WindowFormSection>
      <WindowFormSection title="Como chega">
        <div className={styles.windowMessage}>
          <RuleMessage rule={rule} sender={sender} />
        </div>
      </WindowFormSection>
    </WindowForm>
  );

  const limitsSegment = (
    <WindowForm>
      <WindowFormSection title="Silêncio">
        <WindowFormRow columns={3}>
          <Field label="Não envia a partir de">
            <Select label="Não envia a partir de" value={rule.quietFrom} options={hours} onChange={(quietFrom) => set("quietFrom", quietFrom)} />
          </Field>
          <Field label="Volta a enviar às">
            <Select label="Volta a enviar às" value={rule.quietTo} options={hours} onChange={(quietTo) => set("quietTo", quietTo)} />
          </Field>
          <Field label="Não pergunta de novo por">
            <Select<number> label="Não pergunta de novo por" value={rule.cooldownDays} options={cooldowns} onChange={(cooldownDays) => set("cooldownDays", cooldownDays)} />
          </Field>
        </WindowFormRow>
      </WindowFormSection>
      <WindowFormSection>
        <fieldset className={styles.checks}>
          <legend>Tipos de projeto</legend>
          {services.map((service) => (
            <Checkbox key={service} checked={rule.services.includes(service)} onChange={(event) => set("services", event.target.checked ? [...rule.services, service] : rule.services.filter((item) => item !== service))}>
              {serviceLabels[service].label}
            </Checkbox>
          ))}
        </fieldset>
      </WindowFormSection>
      <WindowFormSection title="Situação">
        <Switch checked={rule.active} onChange={(event) => set("active", event.target.checked)}>
          Regra ligada
        </Switch>
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open={open}
      onClose={onClose}
      eyebrow="Regra de disparo"
      title={editing ? "Editar regra" : "Nova regra"}
      formRef={form}
      floating={floating}
      onSubmit={(event) => void save(event)}
      identity={
        <WindowIdentity
          media={<LightningIcon weight="duotone" />}
          title={rule.name.trim() || "Nome da regra"}
          lines={[
            { icon: ClipboardTextIcon, label: survey?.name ?? "Sem pesquisa" },
            { icon: rule.channel === "email" ? EnvelopeSimpleIcon : WhatsappLogoIcon, label: rule.channel === "email" ? "Por e-mail" : "Por WhatsApp" },
            { icon: ClockIcon, label: ruleSentence(rule) },
          ]}
          badges={<DataTableStatus tone={rule.active ? "success" : "neutral"}>{rule.active ? "Ligada" : "Desligada"}</DataTableStatus>}
        />
      }
      segments={[
        { id: "rule", label: "Regra", icon: LightningIcon, content: ruleSegment },
        { id: "message", label: "Mensagem", icon: rule.channel === "email" ? EnvelopeSimpleIcon : WhatsappLogoIcon, content: messageSegment },
        { id: "limits", label: "Limites", icon: ClockIcon, content: limitsSegment },
      ]}
      segment={step}
      onSegmentChange={(id) => setStep(id as Step)}
      footer={
        <>
          {error && !nameError && <WindowFormAlert>{error}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={pending}>
            {editing ? "Salvar regra" : "Criar regra"}
          </Button>
        </>
      }
    />
  );
}
