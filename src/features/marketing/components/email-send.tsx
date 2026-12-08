"use client";

import { BracketsCurlyIcon, CheckCircleIcon, PencilSimpleIcon, UsersThreeIcon, WarningCircleIcon, XCircleIcon } from "@/components/ui/icon";
import { useRef } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { emailVariables } from "../email-blocks";
import { formatCount } from "../email-catalog";
import type { EmailCheck } from "../email-checks";
import { fillVariables } from "../email-render";
import type { ContactList, EmailCampaign } from "../types";
import { EmailFrame } from "./email-frame";
import styles from "./email-send.module.css";

export type EmailMeta = Pick<EmailCampaign, "name" | "subject" | "preheader" | "fromName" | "fromEmail" | "audience">;

export type EmailSendProps = {
  meta: EmailMeta;
  lists: ContactList[];
  checks: EmailCheck[];
  reach: number;
  /** O HTML do e-mail como chega, para a miniatura. */
  html: string;
  /** Só depois de tentar enviar os campos obrigatórios mostram o erro. */
  attempted: boolean;
  onChange: (patch: Partial<EmailMeta>) => void;
  onEdit: () => void;
};

const LIMITS = { name: 80, subject: 150, preheader: 140, fromName: 60, fromEmail: 120 };

const plain = (text: string) => fillVariables(text).replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');

// A segunda etapa do e-mail: o que a pessoa vê antes de abrir, quem assina, para quem vai e a conferência do
// que falta. Na coluna de 44rem dos formulários da casa, com o fio de ponta a ponta entre as partes; nada de
// cartão dentro de cartão.
export function EmailSend({ meta, lists, checks, reach, html, attempted, onChange, onEdit }: EmailSendProps) {
  const subjectField = useRef<HTMLInputElement>(null);
  const pending = checks.filter((check) => !check.ok);
  const failed = (id: string) => attempted && checks.some((check) => check.id === id && !check.ok);

  const insertVariable = (key: string) => {
    const at = subjectField.current?.selectionStart ?? meta.subject.length;
    onChange({ subject: `${meta.subject.slice(0, at)}{{${key}}}${meta.subject.slice(at)}`.slice(0, LIMITS.subject) });
  };

  const toggleList = (id: string, on: boolean) => onChange({ audience: on ? [...meta.audience, id] : meta.audience.filter((item) => item !== id) });

  return (
    <div className={styles.scroll}>
      <div className={styles.page}>
        <section className={styles.section} aria-labelledby="email-envio-mensagem">
          <Text as="h2" id="email-envio-mensagem" variant="headline" weight="semibold">
            Mensagem
          </Text>
          <Field label="Nome interno">
            <Input value={meta.name} maxLength={LIMITS.name} placeholder="Só a equipe vê, na lista de e-mails" onChange={(event) => onChange({ name: event.target.value })} />
          </Field>
          <Field label="Assunto" required error={failed("subject") ? "Escreva o assunto" : undefined} revealError={attempted}>
            <Input
              ref={subjectField}
              value={meta.subject}
              maxLength={LIMITS.subject}
              placeholder="O que faz a pessoa abrir"
              iconEnd={
                <DropdownMenu
                  label="Adicionar variável"
                  triggerLabel="Adicionar variável ao assunto"
                  icon={<BracketsCurlyIcon />}
                  size="sm"
                  searchable={false}
                  sections={[{ id: "vars", label: "Personalizar com", items: emailVariables.map((item) => ({ id: item.key, label: item.label, suffix: `{{${item.key}}}`, onSelect: () => insertVariable(item.key) })) }]}
                />
              }
              onChange={(event) => onChange({ subject: event.target.value })}
            />
          </Field>
          <Field label="Texto de apoio">
            <Input value={meta.preheader} maxLength={LIMITS.preheader} placeholder="Aparece ao lado do assunto na caixa de entrada" onChange={(event) => onChange({ preheader: event.target.value })} />
          </Field>
          <div className={styles.inbox} aria-label="Como aparece na caixa de entrada">
            <Avatar name={meta.fromName || "Remetente"} size="sm" />
            <span className={styles.inboxText}>
              <strong>{meta.fromName || "Remetente"}</strong>
              <span>
                <b>{plain(meta.subject) || "Sem assunto"}</b>
                {meta.preheader && <> {plain(meta.preheader)}</>}
              </span>
            </span>
            <small>09:41</small>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="email-envio-remetente">
          <Text as="h2" id="email-envio-remetente" variant="headline" weight="semibold">
            Remetente
          </Text>
          <div className={styles.pair}>
            <Field label="Nome de quem envia" required error={failed("sender") ? "Confira o nome e o e-mail" : undefined} revealError={attempted}>
              <Input value={meta.fromName} maxLength={LIMITS.fromName} onChange={(event) => onChange({ fromName: event.target.value })} />
            </Field>
            <Field label="E-mail de envio" required>
              <Input type="email" value={meta.fromEmail} maxLength={LIMITS.fromEmail} onChange={(event) => onChange({ fromEmail: event.target.value.trim() })} />
            </Field>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="email-envio-publico">
          <div className={styles.sectionHead}>
            <Text as="h2" id="email-envio-publico" variant="headline" weight="semibold">
              Público
            </Text>
            <span className={styles.reach} data-invalid={failed("audience") || undefined} role={failed("audience") ? "alert" : undefined}>
              <UsersThreeIcon aria-hidden="true" />
              {failed("audience") ? "Escolha ao menos uma lista" : `${formatCount(reach)} ${reach === 1 ? "contato recebe" : "contatos recebem"}`}
            </span>
          </div>
          <ul className={styles.lists}>
            {lists.map((list) => (
              <li key={list.id}>
                <Checkbox checked={meta.audience.includes(list.id)} onChange={(event) => toggleList(list.id, event.target.checked)}>
                  <span className={styles.listCopy}>
                    <span className={styles.listName}>{list.name}</span>
                    <small>{list.description}</small>
                  </span>
                </Checkbox>
                <Badge tone="neutral" size="sm">
                  {list.kind === "segmento" ? "Segmento" : "Lista"}
                </Badge>
                <span className={styles.listCount}>{formatCount(list.count)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.section} aria-labelledby="email-envio-conferencia">
          <div className={styles.sectionHead}>
            <Text as="h2" id="email-envio-conferencia" variant="headline" weight="semibold">
              Conferência
            </Text>
            <Text as="span" variant="footnote" tone="secondary">
              {pending.length === 0 ? "Tudo certo para enviar" : `${pending.length} ${pending.length === 1 ? "ponto para rever" : "pontos para rever"}`}
            </Text>
          </div>
          <div className={styles.review}>
            <ul className={styles.checks}>
              {checks.map((check) => (
                <li key={check.id} data-ok={check.ok || undefined} data-level={check.level}>
                  {check.ok ? <CheckCircleIcon weight="fill" aria-hidden="true" /> : check.level === "error" ? <XCircleIcon weight="fill" aria-hidden="true" /> : <WarningCircleIcon weight="fill" aria-hidden="true" />}
                  <span>
                    {check.label}
                    {!check.ok && check.hint && <small>{check.hint}</small>}
                  </span>
                </li>
              ))}
            </ul>
            <div className={styles.thumb}>
              <div className={styles.thumbFrame}>
                <EmailFrame html={html} scale={0.4} height={300} title="Miniatura do e-mail" />
              </div>
              <Button size="sm" radius="md" variant="outline" iconStart={<PencilSimpleIcon />} onClick={onEdit}>
                Editar conteúdo
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
