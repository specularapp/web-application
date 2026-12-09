"use client";

import { BracketsCurlyIcon, CheckIcon, DeviceMobileIcon, ListBulletsIcon, NotePencilIcon, PaperPlaneTiltIcon, PlusIcon, SquaresFourIcon, TrashIcon, WhatsappLogoIcon } from "@/components/ui/icon";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Text } from "@/components/ui/text";
import { Textarea } from "@/components/ui/textarea";
import { callAction } from "@/lib/action";
import { deleteTemplateAction, saveTemplateAction } from "../actions";
import { categoryLabels, templateStatusLabels, variableCount, type TemplateButton, type TemplateCategory, type WhatsappTemplate } from "../types";
import type { MockSender } from "@/components/ui/message-mockup";
import { WhatsappPreview } from "./whatsapp-preview";
import styles from "./whatsapp.module.css";

type Step = "template" | "content" | "buttons" | "preview";
type Language = "pt_BR" | "en_US" | "es_ES";

const categoryOptions = (["MARKETING", "UTILITY", "AUTHENTICATION"] as const).map((value) => ({ value, label: categoryLabels[value], caption: value === "MARKETING" ? "Ofertas, novidades e convites" : value === "UTILITY" ? "Avisos de pedido, cobrança e agenda" : "Códigos de acesso" }));
const languageOptions = [
  { value: "pt_BR" as const, label: "Português (Brasil)" },
  { value: "en_US" as const, label: "Inglês (EUA)" },
  { value: "es_ES" as const, label: "Espanhol" },
];
const buttonTypeOptions = [
  { value: "QUICK_REPLY" as const, label: "Resposta rápida" },
  { value: "URL" as const, label: "Abrir link" },
];
const fieldSteps: Record<string, Step> = { name: "template", category: "template", language: "template", headerText: "content", body: "content", footer: "content", examples: "content", buttons: "buttons" };

/** O nome que a Meta aceita, escrito a partir do que a pessoa digita: "Boas-vindas Cliente" vira boas_vindas_cliente. */
const metaName = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+/, "")
    .slice(0, 512);

export const statusTone = (status: WhatsappTemplate["status"]) => (status === "approved" ? "success" : status === "rejected" ? "danger" : status === "pending" ? "info" : status === "draft" ? "neutral" : "warning");

/**
 * Um modelo do WhatsApp (2026-12-09), na janela em segmentos da casa. **Modelo** é o nome, a categoria e a língua que
 * a Meta exige; **Conteúdo** é o cabeçalho, a mensagem com as variáveis {{1}}, {{2}} e um exemplo de cada (a Meta usa na
 * revisão), e o rodapé; **Botões** são as respostas rápidas e os links. O balão mostra como chega. Rascunho e rejeitado
 * se editam; o que está na Meta só se lê e se apaga.
 */
export function TemplateWindow({ template, connected, sender, onClose }: { template: WhatsappTemplate | null; connected: boolean; sender: MockSender; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const bodyField = useRef<HTMLTextAreaElement>(null);
  const editable = !template || template.status === "draft" || template.status === "rejected";
  const [step, setStep] = useState<Step>("template");
  const [name, setName] = useState(template?.name ?? "");
  const [category, setCategory] = useState<TemplateCategory>(template?.category ?? "MARKETING");
  const [language, setLanguage] = useState<Language>((template?.language as Language) ?? "pt_BR");
  const [headerText, setHeaderText] = useState(template?.headerText ?? "");
  const [body, setBody] = useState(template?.body ?? "");
  const [footer, setFooter] = useState(template?.footer ?? "");
  const [buttons, setButtons] = useState<TemplateButton[]>(template?.buttons ?? []);
  const [examples, setExamples] = useState<string[]>(template?.examples ?? []);
  const [saving, setSaving] = useState<"draft" | "submit" | "delete" | null>(null);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  const variables = variableCount(body);
  const busy = saving !== null;

  /* A próxima variável entra onde está o cursor, com o número certo, e o cursor fica logo depois dela. */
  const insertVariable = () => {
    const token = `{{${variables + 1}}}`;
    const field = bodyField.current;
    const start = field?.selectionStart ?? body.length;
    const end = field?.selectionEnd ?? body.length;
    const next = `${body.slice(0, start)}${token}${body.slice(end)}`.slice(0, 1024);
    setBody(next);
    requestAnimationFrame(() => {
      field?.focus();
      field?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const save = async (submit: boolean) => {
    if (busy) return;
    setSaving(submit ? "submit" : "draft");
    setError(null);
    const result = await callAction(
      saveTemplateAction({ id: template?.id ?? null, name, category, language, headerText, body, footer, buttons, examples: examples.slice(0, variables), submit }),
    );
    setSaving(null);
    if (!result.ok) {
      setError({ message: result.error, field: result.field });
      const target = result.field ? fieldSteps[result.field.split(".")[0] ?? ""] : undefined;
      if (target) setStep(target);
      router.refresh();
      return;
    }
    toast({ title: submit ? "Modelo enviado para a Meta" : "Rascunho salvo", description: submit ? "A Meta costuma responder em minutos. Sincronize para trazer a aprovação." : "Envie para aprovação quando estiver pronto.", tone: "success" });
    onClose();
  };

  const remove = async () => {
    if (!template || busy) return;
    setSaving("delete");
    const result = await callAction(deleteTemplateAction({ id: template.id }));
    setSaving(null);
    if (!result.ok) return setError({ message: result.error });
    toast({ title: "Modelo apagado", description: template.name, tone: "success" });
    onClose();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void save(connected);
  };
  const close = () => {
    if (!busy) onClose();
  };
  const floating: FloatingActions = editable
    ? { primary: { label: connected ? "Enviar para aprovação" : "Salvar rascunho", icon: <PaperPlaneTiltIcon weight="bold" />, loading: busy, onClick: () => form.current?.requestSubmit() }, cancel: { label: "Fechar", onClick: close } }
    : { cancel: { label: "Fechar", onClick: close } };
  const errorOf = (field: string) => (error?.field === field ? error.message : undefined);
  const known = Boolean(error?.field && error.field.split(".")[0]! in fieldSteps);

  const templateSegment = (
    <WindowForm>
      <WindowFormSection title="Modelo">
        <Field label="Nome" required revealError error={errorOf("name")}>
          <Input type="text" value={name} maxLength={512} placeholder="boas_vindas_cliente" disabled={!editable || busy} onChange={(event) => setName(metaName(event.target.value))} />
        </Field>
        <WindowFormRow>
          <Field label="Categoria" required revealError error={errorOf("category")}>
            <Select<TemplateCategory> label="Categoria" options={categoryOptions} value={category} disabled={!editable || busy} onChange={setCategory} />
          </Field>
          <Field label="Língua" required revealError error={errorOf("language")}>
            <Select<Language> label="Língua" options={languageOptions} value={language} disabled={!editable || busy} onChange={setLanguage} />
          </Field>
        </WindowFormRow>
        {template?.rejectionReason && <WindowFormAlert>A Meta rejeitou: {template.rejectionReason}. Ajuste e envie de novo.</WindowFormAlert>}
      </WindowFormSection>
    </WindowForm>
  );

  const contentSegment = (
    <WindowForm>
      <WindowFormSection title="Mensagem">
        <Field label="Cabeçalho" revealError error={errorOf("headerText")}>
          <Input type="text" value={headerText} maxLength={60} placeholder="Opcional, em negrito no topo" disabled={!editable || busy} onChange={(event) => setHeaderText(event.target.value)} />
        </Field>
        <Field label="Texto" required revealError error={errorOf("body")}>
          <Textarea ref={bodyField} rows={5} value={body} maxLength={1024} placeholder="Olá, {{1}}! Seu pedido {{2}} saiu para entrega." disabled={!editable || busy} onChange={(event) => setBody(event.target.value)} />
        </Field>
        {editable && (
          <Button variant="secondary" size="sm" radius="md" iconStart={<BracketsCurlyIcon />} disabled={busy || variables >= 20} onClick={insertVariable}>
            Inserir variável {`{{${variables + 1}}}`}
          </Button>
        )}
        <Field label="Rodapé" revealError error={errorOf("footer")}>
          <Input type="text" value={footer} maxLength={60} placeholder="Opcional, apagado no fim" disabled={!editable || busy} onChange={(event) => setFooter(event.target.value)} />
        </Field>
      </WindowFormSection>
      {variables > 0 && (
        <WindowFormSection title="Exemplos das variáveis">
          {Array.from({ length: variables }, (_, index) => (
            <Field key={index} label={`{{${index + 1}}}`} required revealError error={index === 0 ? errorOf("examples") : undefined}>
              <Input
                type="text"
                value={examples[index] ?? ""}
                maxLength={200}
                placeholder={index === 0 ? "Maria" : "Um exemplo real"}
                disabled={!editable || busy}
                onChange={(event) => setExamples((current) => Object.assign([...current], { [index]: event.target.value }))}
              />
            </Field>
          ))}
        </WindowFormSection>
      )}
    </WindowForm>
  );

  const buttonsSegment = (
    <WindowForm>
      <WindowFormSection>
        {buttons.length === 0 && (
          <Text as="p" variant="footnote" tone="tertiary">
            Sem botões. Respostas rápidas viram toque de um clique para o contato; links abrem o site.
          </Text>
        )}
        <ul className={styles.list} hidden={buttons.length === 0}>
          {buttons.map((button, index) => (
            <li key={index} className={styles.row}>
              <span className={styles.buttonRow}>
                <Select<TemplateButton["type"]>
                  label={`Tipo do botão ${index + 1}`}
                  options={buttonTypeOptions}
                  value={button.type}
                  disabled={!editable || busy}
                  onChange={(type) => setButtons((current) => current.map((entry, position) => (position === index ? { ...entry, type } : entry)))}
                />
                <Input type="text" aria-label={`Texto do botão ${index + 1}`} value={button.text} maxLength={25} placeholder="Quero saber mais" disabled={!editable || busy} onChange={(event) => setButtons((current) => current.map((entry, position) => (position === index ? { ...entry, text: event.target.value } : entry)))} />
                <IconButton label={`Tirar o botão ${index + 1}`} variant="ghost" size="sm" disabled={!editable || busy} onClick={() => setButtons((current) => current.filter((_, position) => position !== index))}>
                  <TrashIcon />
                </IconButton>
              </span>
              {button.type === "URL" && (
                <Input type="url" aria-label={`Link do botão ${index + 1}`} value={button.url ?? ""} placeholder="https://seusite.com.br" disabled={!editable || busy} onChange={(event) => setButtons((current) => current.map((entry, position) => (position === index ? { ...entry, url: event.target.value } : entry)))} />
              )}
            </li>
          ))}
        </ul>
        {editable && (
          <Button variant="secondary" size="sm" radius="md" iconStart={<PlusIcon />} disabled={busy || buttons.length >= 10} onClick={() => setButtons((current) => [...current, { type: "QUICK_REPLY", text: "" }])}>
            Adicionar botão
          </Button>
        )}
        {errorOf("buttons") && <WindowFormAlert>{errorOf("buttons")}</WindowFormAlert>}
      </WindowFormSection>
    </WindowForm>
  );

  const previewSegment = (
    <div className={styles.preview}>
      <WhatsappPreview sender={sender} message={{ headerText, body, footer, buttons }} values={examples} />
    </div>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={busy}
      eyebrow="Modelo do WhatsApp"
      title={template ? template.name : "Novo modelo"}
      formRef={editable ? form : undefined}
      floating={floating}
      onSubmit={editable ? submit : undefined}
      segment={step}
      onSegmentChange={(id) => setStep(id as Step)}
      identity={
        <WindowIdentity
          media={<WhatsappLogoIcon aria-hidden="true" />}
          title={name || "Modelo sem nome"}
          pills={
            <>
              <WindowPill>{language}</WindowPill>
              <WindowPill icon={SquaresFourIcon}>{categoryLabels[category]}</WindowPill>
            </>
          }
          lines={[{ icon: ListBulletsIcon, label: variables === 0 ? "Sem variáveis" : `${variables} ${variables === 1 ? "variável" : "variáveis"}` }]}
          badges={
            <Badge tone={statusTone(template?.status ?? "draft")} size="sm">
              {templateStatusLabels[template?.status ?? "draft"]}
            </Badge>
          }
        />
      }
      segments={[
        { id: "template", label: "Modelo", icon: NotePencilIcon, content: templateSegment },
        { id: "content", label: "Conteúdo", icon: WhatsappLogoIcon, content: contentSegment },
        { id: "buttons", label: "Botões", icon: SquaresFourIcon, count: buttons.length || undefined, content: buttonsSegment },
        { id: "preview", label: "Como chega", icon: DeviceMobileIcon, content: previewSegment },
      ]}
      actions={template ? [{ label: saving === "delete" ? "Apagando" : "Apagar modelo", icon: TrashIcon, tone: "danger", disabled: busy, onClick: () => void remove() }] : undefined}
      footer={
        <>
          {error && !known && <WindowFormAlert>{error.message}</WindowFormAlert>}
          {!connected && editable && !error && <WindowFormAlert>O WhatsApp não está conectado: o modelo fica como rascunho até você conectar em Configurações, Canais.</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={busy} onClick={close}>
            {editable ? "Cancelar" : "Fechar"}
          </Button>
          {editable && (
            <>
              <Button variant="outline" size="sm" radius="md" loading={saving === "draft"} disabled={busy} onClick={() => void save(false)}>
                Salvar rascunho
              </Button>
              {connected && (
                <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving === "submit"} disabled={busy}>
                  Enviar para aprovação
                </Button>
              )}
            </>
          )}
        </>
      }
    />
  );
}
