import type { ReactNode } from "react";
import { ArrowClockwiseIcon, LockSimpleIcon } from "../icon";
import styles from "./device-frame.module.css";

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

export type BrowserFrameProps = {
  /** O endereço na barra, sem o protocolo: `mail.exemplo.com.br`. */
  address: string;
  children: ReactNode;
};

/** A janela do navegador no computador: os três botões, a barra de endereço no meio e o conteúdo rolando por dentro. */
export function BrowserFrame({ address, children }: BrowserFrameProps) {
  return (
    <div className={styles.browser} data-scheme="light">
      <div className={styles.browserBar}>
        <span className={styles.lights} aria-hidden="true">
          <i data-light="close" />
          <i data-light="min" />
          <i data-light="max" />
        </span>
        <span className={styles.address}>
          <LockSimpleIcon weight="fill" aria-hidden="true" />
          {address}
          <ArrowClockwiseIcon className={styles.reload} aria-hidden="true" />
        </span>
        <span className={styles.lights} aria-hidden="true" />
      </div>
      <div className={styles.browserBody}>{children}</div>
    </div>
  );
}

export type PhoneFrameProps = {
  /** A faixa sob a barra de status: a barra do aplicativo (o voltar da caixa de entrada) ou o endereço da página. */
  bar?: ReactNode;
  children: ReactNode;
};

/** O celular na proporção de verdade (tela de 393 por 852), com aro, ilha dinâmica, barra de status e o conteúdo rolando por dentro. */
export function PhoneFrame({ bar, children }: PhoneFrameProps) {
  return (
    <div className={styles.phone} data-scheme="light">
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
        {bar && (
          <div className={styles.phoneBar} aria-hidden="true">
            {bar}
          </div>
        )}
        <div className={styles.phoneScroll}>{children}</div>
        <span className={styles.homeBar} aria-hidden="true" />
      </div>
    </div>
  );
}

/** O endereço da página na barra do celular, para a prévia de uma página pública. */
export function PhoneAddress({ address }: { address: string }) {
  return (
    <span className={styles.phoneAddress}>
      <LockSimpleIcon weight="fill" aria-hidden="true" />
      {address}
    </span>
  );
}
