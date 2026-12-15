"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { ProhibitIcon } from "@/components/ui/icon";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { LOSS_NOTE_MAX, lossReasonLabels, lossReasonValues, type LossInput, type LossReason } from "../loss";
import styles from "./loss-reason-dialog.module.css";

export type LossReasonDialogProps = {
  open: boolean;
  /** A venda que está indo para a etapa de perda e o nome dessa etapa, para o cabeçalho. */
  title: string;
  stageLabel: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (loss: LossInput) => void;
};

/**
 * O motivo da perda (2026-12-14, a pedido: "sempre que eu for movimentar para essa etapa, eu coloco uma
 * justificativa"): abre quando a venda vai para uma etapa de perda, por qualquer caminho (arrastar, o menu do cartão
 * ou a ficha). As objeções comuns num dropdown com busca (a pedido: "o motivo precisa ser dropdown") e "Outro", que
 * torna o texto obrigatório; o detalhe vale para qualquer motivo. Cancelar deixa a venda onde estava.
 */
export function LossReasonDialog({ open, onCancel, ...props }: LossReasonDialogProps) {
  return (
    <Dialog open={open} onClose={onCancel} label={`Motivo para ${props.stageLabel}`} size="sm" surface="solid">
      {open && <LossReasonForm onCancel={onCancel} {...props} />}
    </Dialog>
  );
}

function LossReasonForm({ title, stageLabel, busy = false, onCancel, onConfirm }: Omit<LossReasonDialogProps, "open">) {
  const [reason, setReason] = useState<LossReason | null>(null);
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);

  const other = reason === "other";
  const noteMissing = other && note.trim().length < 3;
  const confirm = () => {
    setTried(true);
    if (!reason || noteMissing) return;
    onConfirm({ lostReason: reason, lostNote: note.trim() });
  };

  return (
    <>
      <DialogHeader
        title={`Por que foi para ${stageLabel}?`}
        description={title}
        before={
          <span className={styles.mark} aria-hidden="true">
            <ProhibitIcon />
          </span>
        }
        onClose={onCancel}
        closeDisabled={busy}
      />

      <div className={styles.body}>
        <Field label="Motivo" required error={tried && !reason ? "Escolha o motivo." : undefined} revealError={tried && !reason}>
          <Select
            label="Motivo"
            searchable
            searchPlaceholder="Buscar motivo"
            placeholder="Escolha o motivo"
            emptyLabel="Nenhum motivo com esse nome."
            invalid={tried && !reason}
            disabled={busy}
            value={reason ?? undefined}
            onChange={(value) => setReason(value as LossReason)}
            options={lossReasonValues.map((value) => ({ value, label: lossReasonLabels[value] }))}
          />
        </Field>

        <Field
          label={other ? "Qual foi o motivo?" : "Detalhes"}
          required={other}
          error={tried && noteMissing ? "Escreva o motivo." : undefined}
          revealError={tried && noteMissing}
        >
          <Textarea
            rows={3}
            value={note}
            maxLength={LOSS_NOTE_MAX}
            invalid={tried && noteMissing}
            disabled={busy}
            placeholder={other ? "Escreva o motivo" : "Opcional: o que o cliente disse"}
            onChange={(change) => setNote(change.target.value)}
          />
        </Field>
      </div>

      <DialogFooter mobile="always">
        <Button variant="outline" radius="md" disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
        <Button radius="md" iconStart={<ProhibitIcon />} loading={busy} onClick={confirm}>
          Mover para {stageLabel}
        </Button>
      </DialogFooter>
    </>
  );
}
