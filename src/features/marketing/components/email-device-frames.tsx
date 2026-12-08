"use client";

import { CaretLeftIcon } from "@/components/ui/icon";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { BrowserFrame, PhoneFrame } from "@/components/ui/device-frame";
import { sampleValues } from "../email-blocks";
import styles from "./email-device-frames.module.css";

/*
 * O e-mail dentro dos aparelhos da casa (`components/ui/device-frame`): aparece como na caixa de entrada, com
 * assunto, remetente e hora em cima do corpo, para a prévia ser a experiência inteira de quem recebe, e não só o
 * HTML solto.
 */

const fill = (text: string) => text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key: string) => sampleValues[key] ?? match);

const mailHost = (email: string) => `mail.${email.split("@")[1] || "exemplo.com.br"}`;

export type MailMeta = { subject: string; preheader?: string; fromName: string; fromEmail: string };

/** O cabeçalho do e-mail aberto, como num leitor de e-mail: assunto, quem mandou, para quem e quando. */
function MailHeader({ meta, compact = false }: { meta: MailMeta; compact?: boolean }) {
  return (
    <div className={styles.mailHead} data-compact={compact || undefined}>
      <h3 className={styles.mailSubject}>{fill(meta.subject) || "Sem assunto"}</h3>
      <div className={styles.mailFrom}>
        <Avatar name={meta.fromName || "Remetente"} size="sm" className={styles.mailAvatar} />
        <span className={styles.mailWho}>
          <span>
            <strong>{meta.fromName}</strong>
            {!compact && <small>&lt;{meta.fromEmail}&gt;</small>}
          </span>
          <small>para {sampleValues.primeiro_nome}</small>
        </span>
        <small className={styles.mailWhen}>{compact ? "09:41" : "Hoje, 09:41"}</small>
      </div>
    </div>
  );
}

/** O e-mail aberto na janela do navegador: o cabeçalho da mensagem e o corpo no meio. */
export function SafariFrame({ meta, children }: { meta: MailMeta; children: ReactNode }) {
  return (
    <BrowserFrame address={mailHost(meta.fromEmail)}>
      <MailHeader meta={meta} />
      <div className={styles.safariMail}>{children}</div>
    </BrowserFrame>
  );
}

/** O e-mail aberto no aplicativo de e-mail do celular, com o voltar para a caixa de entrada. */
export function IPhoneFrame({ meta, children }: { meta: MailMeta; children: ReactNode }) {
  return (
    <PhoneFrame
      bar={
        <>
          <CaretLeftIcon />
          Entrada
        </>
      }
    >
      <MailHeader meta={meta} compact />
      <div className={styles.phoneMail}>{children}</div>
    </PhoneFrame>
  );
}
