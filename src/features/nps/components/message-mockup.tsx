import { ArrowSquareOutIcon, CaretLeftIcon, ChecksIcon, MicrophoneIcon, PlusIcon, SealCheckIcon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/avatar";
import { PhoneFrame } from "@/components/ui/device-frame";
import styles from "./message-mockup.module.css";

export type MockMessage = { day: string; time: string; text: string; note?: string };

/** Quem assina a mensagem: a equipe, com a logo quando há. */
export type MockSender = { name: string; logoUrl?: string | null };

/*
 * A mensagem do disparo como chega ao cliente, dentro do celular da casa (`components/ui/device-frame`), na
 * proporção de verdade: a conversa do WhatsApp ou o e-mail aberto no aplicativo. Nada aqui é clicável. Em tela
 * estreita o aparelho encolhe inteiro, para caber sem perder a proporção.
 */

/** A conversa no WhatsApp do cliente: o modelo que chega, com o botão do link, e o lembrete. */
export function WhatsAppMockup({ sender, messages, button }: { sender: MockSender; messages: MockMessage[]; button: string }) {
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
                <div className={styles.waBubble}>
                  <p>{message.text}</p>
                  <span className={styles.waMeta}>
                    {message.time} <ChecksIcon />
                  </span>
                  <span className={styles.waButton}>
                    <ArrowSquareOutIcon />
                    {button}
                  </span>
                </div>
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
