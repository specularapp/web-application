"use client";

import { ArrowClockwiseIcon, CaretLeftIcon, LockSimpleIcon } from "@/components/ui/icon";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { sampleValues } from "../email-blocks";
import styles from "./email-device-frames.module.css";

/*
 * As molduras da prévia do e-mail: a janela do Safari no Mac e o iPhone com a ilha dinâmica. Dentro das duas, o
 * e-mail aparece como na caixa de entrada, com assunto, remetente e hora em cima do corpo, para a prévia ser a
 * experiência inteira de quem recebe, e não só o HTML solto. As duas são ilhas de tema claro: aparelho e caixa
 * de entrada não acompanham o tema do aplicativo.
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

/* Os três glifos da barra de status, desenhados como os do iOS (as barras do sinal, o leque do Wi-Fi e a
   bateria com o pino) e não com os ícones do aplicativo, que têm outro traço. */
function SignalGlyph() {
  return (
    <svg viewBox="0 0 18 12" width="18" height="12" fill="currentColor" aria-hidden="true">
      <rect x="0" y="7.5" width="3" height="4.5" rx="0.8" />
      <rect x="5" y="5" width="3" height="7" rx="0.8" />
      <rect x="10" y="2.5" width="3" height="9.5" rx="0.8" />
      <rect x="15" y="0" width="3" height="12" rx="0.8" />
    </svg>
  );
}

function WifiGlyph() {
  return (
    <svg viewBox="0 0 17 12" width="17" height="12" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
      <path d="M1.43 5.33a10 10 0 0 1 14.14 0" />
      <path d="M4.33 8.23a5.9 5.9 0 0 1 8.34 0" />
      <path d="M8.5 12 6.45 9.95a2.9 2.9 0 0 1 4.1 0Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

function BatteryGlyph() {
  return (
    <svg viewBox="0 0 27 13" width="27" height="13" fill="currentColor" aria-hidden="true">
      <rect x="0.5" y="0.5" width="23" height="12" rx="3.8" fill="none" stroke="currentColor" strokeOpacity="0.4" />
      <rect x="2" y="2" width="20" height="9" rx="2.5" />
      <path d="M25 4.5v4c.8-.3 1.5-1.1 1.5-2s-.7-1.7-1.5-2Z" fillOpacity="0.45" />
    </svg>
  );
}

/** A janela do Safari: os três botões, a barra de endereço no meio e o conteúdo rolando por dentro. */
export function SafariFrame({ meta, children }: { meta: MailMeta; children: ReactNode }) {
  return (
    <div className={styles.safari} data-scheme="light">
      <div className={styles.safariBar}>
        <span className={styles.lights} aria-hidden="true">
          <i data-light="close" />
          <i data-light="min" />
          <i data-light="max" />
        </span>
        <span className={styles.address}>
          <LockSimpleIcon weight="fill" aria-hidden="true" />
          {mailHost(meta.fromEmail)}
          <ArrowClockwiseIcon className={styles.reload} aria-hidden="true" />
        </span>
        <span className={styles.lights} data-ghost aria-hidden="true" />
      </div>
      <div className={styles.safariBody}>
        <MailHeader meta={meta} />
        <div className={styles.safariMail}>{children}</div>
      </div>
    </div>
  );
}

/** O iPhone na proporção de verdade (tela de 393 por 852), com aro, ilha dinâmica, barra de status e o app de e-mail. */
export function IPhoneFrame({ meta, children }: { meta: MailMeta; children: ReactNode }) {
  return (
    <div className={styles.iphone} data-scheme="light">
      <span className={styles.sideButton} data-side="left" aria-hidden="true" />
      <span className={styles.sideButton} data-side="right" aria-hidden="true" />
      <div className={styles.screen}>
        <div className={styles.statusBar} aria-hidden="true">
          <strong>9:41</strong>
          <span className={styles.island} />
          <span className={styles.statusIcons}>
            <SignalGlyph />
            <WifiGlyph />
            <BatteryGlyph />
          </span>
        </div>
        <div className={styles.appBar} aria-hidden="true">
          <CaretLeftIcon />
          Entrada
        </div>
        <div className={styles.phoneScroll}>
          <MailHeader meta={meta} compact />
          <div className={styles.phoneMail}>{children}</div>
        </div>
        <span className={styles.homeBar} aria-hidden="true" />
      </div>
    </div>
  );
}
