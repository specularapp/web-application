import type { ReactNode } from "react";
import { ArrowBendUpLeftIcon, ArrowSquareOutIcon, CaretLeftIcon, ChecksIcon, MicrophoneIcon, PlusIcon, SealCheckIcon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/avatar";
import { PhoneFrame } from "@/components/ui/device-frame";
import styles from "./message-mockup.module.css";

/** Um botão do modelo: link abre o site, resposta rápida devolve o texto para a conversa. */
export type MockButton = { text: string; kind: "link" | "reply" };

/**
 * Uma mensagem da conversa. `content` desenha o corpo no lugar de `text` (as variáveis em destaque, por exemplo); `text`
 * segue sendo o que o leitor de tela ouve. Cabeçalho, rodapé e botões são os do modelo do WhatsApp (2026-12-09).
 */
export type MockMessage = {
  day: string;
  time: string;
  text: string;
  note?: string;
  content?: ReactNode;
  header?: string | null;
  footer?: string | null;
  buttons?: MockButton[];
  /** Um cartão próprio no lugar do balão, como o do Pix, que o WhatsApp desenha do jeito dele (2026-12-14). */
  custom?: ReactNode;
};

/** Quem assina a mensagem: a equipe, com a logo quando há. */
export type MockSender = { name: string; logoUrl?: string | null };

/*
 * A mensagem do disparo como chega ao cliente, dentro do celular da casa (`components/ui/device-frame`), na
 * proporção de verdade: a conversa do WhatsApp ou o e-mail aberto no aplicativo. Nada aqui é clicável. Em tela
 * estreita o aparelho encolhe inteiro, para caber sem perder a proporção.
 */

/**
 * A conversa no WhatsApp do cliente: o modelo que chega, com o cabeçalho, o rodapé e os botões, e o lembrete. `button`
 * é o botão de link de quem não passa os botões por mensagem (a pesquisa do NPS).
 */
export function WhatsAppMockup({ sender, messages, button }: { sender: MockSender; messages: MockMessage[]; button?: string }) {
  return (
    <div className={styles.fit} role="img" aria-label={`Prévia no WhatsApp: ${messages.map((message) => message.text).join(" ")}`}>
      <PhoneFrame>
        <div className={styles.wa} aria-hidden="true">
          <div className={styles.waHead}>
            <CaretLeftIcon />
            <Avatar name={sender.name} src={sender.logoUrl ?? undefined} seed={sender.name} size="sm" shape="circle" />
            <span className={styles.waTitle}>
              <strong>
                <span>{sender.name}</span>
                <SealCheckIcon weight="fill" />
              </strong>
              <small>Conta comercial</small>
            </span>
          </div>
          <div className={styles.waChat}>
            {messages.map((message, index) => (
              <div key={index} className={styles.waGroup}>
                <span className={styles.waDay}>{message.day}</span>
                {message.note && <span className={styles.waNote}>{message.note}</span>}
                {message.custom ? (
                  <div className={styles.waCustom}>{message.custom}</div>
                ) : (
                <div className={styles.waBubble}>
                  {message.header && <strong className={styles.waHeader}>{message.header}</strong>}
                  <p>{message.content ?? message.text}</p>
                  {message.footer && <small className={styles.waFooter}>{message.footer}</small>}
                  <span className={styles.waMeta}>
                    {message.time} <ChecksIcon />
                  </span>
                  {(message.buttons ?? (button ? [{ text: button, kind: "link" as const }] : [])).map((entry, position) => (
                    <span key={position} className={styles.waButton}>
                      {entry.kind === "link" ? <ArrowSquareOutIcon /> : <ArrowBendUpLeftIcon />}
                      {entry.text}
                    </span>
                  ))}
                </div>
                )}
              </div>
            ))}
          </div>
          <div className={styles.waComposer}>
            <PlusIcon />
            <span className={styles.waField}>Mensagem</span>
            <MicrophoneIcon />
          </div>
        </div>
      </PhoneFrame>
    </div>
  );
}

/** O e-mail aberto no aplicativo de e-mail do cliente: o assunto, quem mandou, para quem e o corpo com o botão da pesquisa. */
export function EmailMockup({ sender, recipient, subject, greeting, button }: { sender: MockSender; recipient: string; subject: string; greeting: string; button: string }) {
  return (
    <div className={styles.fit} role="img" aria-label={`Prévia do e-mail: ${subject}. ${greeting}`}>
      <PhoneFrame
        bar={
          <>
            <CaretLeftIcon />
            Entrada
          </>
        }
      >
        <div className={styles.mail} aria-hidden="true">
          <div className={styles.mailHead}>
            <strong className={styles.mailSubject}>{subject}</strong>
            <div className={styles.mailFrom}>
              <Avatar name={sender.name} src={sender.logoUrl ?? undefined} seed={sender.name} size="sm" shape="circle" />
              <span className={styles.mailWho}>
                <strong>{sender.name}</strong>
                <small>para {recipient}</small>
              </span>
              <small>10:12</small>
            </div>
          </div>
          <div className={styles.mailBody}>
            <div className={styles.mailCard}>
              <Avatar name={sender.name} src={sender.logoUrl ?? undefined} seed={sender.name} size="md" shape="circle" />
              <strong className={styles.mailBrand}>{sender.name}</strong>
              <p>{greeting}</p>
              <span className={styles.mailButton}>{button}</span>
              <small>O link é pessoal e vale para uma resposta.</small>
            </div>
            <p className={styles.mailFoot}>Você recebeu este e-mail porque concluiu um projeto com {sender.name}.</p>
          </div>
        </div>
      </PhoneFrame>
    </div>
  );
}

/**
 * O corpo de um modelo com as variáveis ({{1}}, {{2}}…) trocadas pelos valores, ou em destaque enquanto não há valor:
 * é o que mostra, na prévia, onde o nome e o resto entram (2026-12-09).
 */
export function withVariables(body: string, values: string[] = []): ReactNode[] {
  return body.split(/(\{\{\d+\}\})/g).map((part, index) => {
    const match = /^\{\{(\d+)\}\}$/.exec(part);
    if (!match) return part;
    const value = values[Number(match[1]) - 1];
    if (value) return value;
    return (
      <span key={index} className={styles.waVariable}>
        {part}
      </span>
    );
  });
}
