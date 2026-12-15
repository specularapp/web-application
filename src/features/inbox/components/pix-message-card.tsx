"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { CopyIcon, PixLogoIcon } from "@/components/ui/icon";
import styles from "./pix-message-card.module.css";

export type PixMessageCardProps = {
  /** Em centavos. */
  amount: number;
  /** O código copia e cola; sem ele, o cartão é só a face (a prévia da janela). */
  code?: string;
  /** A hora e os ticks no pé, como no balão. */
  time?: string;
  ticks?: ReactNode;
};

/**
 * O cartão do Pix como o WhatsApp mostra (trazido do ERP da Leange em 2026-12-14, a pedido: "pegue o estilo de enquete
 * e pix que tem no leange-erp e migre para cá"): o verde do próprio WhatsApp, o valor grande e "Pagar com Pix". Na
 * conversa ele abre o detalhe com o código copia e cola e o botão de copiar; na prévia da janela é só a face.
 */
export function PixMessageCard({ amount, code, time, ticks }: PixMessageCardProps) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const value = (amount / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const face = (
    <>
      <span className={styles.face}>
        <strong className={styles.amount}>{value}</strong>
        <span className={styles.pay}>
          Pagar com
          <span className={styles.logo}>
            <PixLogoIcon aria-hidden="true" />
          </span>
        </span>
      </span>
      <span className={styles.footer}>
        <span>Você solicitou um pagamento.</span>
        {(time || ticks) && (
          <span className={styles.meta}>
            {time}
            {ticks}
          </span>
        )}
      </span>
    </>
  );

  const copy = () =>
    void navigator.clipboard
      ?.writeText(code ?? "")
      .then(() => setNotice("Código Pix copiado."))
      .catch(() => setNotice("Selecione o código acima para copiar."));

  return (
    <div className={styles.wrap}>
      {code ? (
        <button type="button" className={styles.card} aria-label={`Detalhes do Pix de ${value}`} aria-expanded={open} onClick={() => setOpen((current) => !current)}>
          {face}
        </button>
      ) : (
        <div className={styles.card}>{face}</div>
      )}
      {code && open && (
        <div className={styles.details}>
          <span className={styles.detailsLabel}>Pix copia e cola</span>
          <code className={styles.code}>{code}</code>
          <div className={styles.detailsActions}>
            <Button variant="outline" size="sm" radius="md" iconStart={<CopyIcon />} onClick={copy}>
              Copiar código Pix
            </Button>
            {notice && (
              <small role="status" className={styles.notice}>
                {notice}
              </small>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
