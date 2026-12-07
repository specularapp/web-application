"use client";

import { XIcon } from "@/components/ui/icon";
import { useId, useState, type FormEvent } from "react";
import { useFloatingActionsRegistration } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Text } from "@/components/ui/text";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { invitableRoleOptions, roleHints } from "@/features/onboarding/labels";
import { callAction } from "@/lib/action";
/* A caixa de um formulário curto da casa: título com o X, os campos e o rodapé com as duas ações. */
import frame from "@/components/ui/name-dialog/name-dialog.module.css";
import { inviteMemberAction } from "../actions";
import type { InvitableRole } from "../schemas";
import type { TeamInvite } from "../service";
import styles from "./invite-dialog.module.css";

const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export type InviteDialogProps = {
  open: boolean;
  onClose: () => void;
  organizationId: string;
  /** O convite que saiu, para a lista ganhar a linha sem esperar a página recarregar. */
  onInvited: (invite: TeamInvite) => void;
};

/**
 * Convidar alguém para a equipe (2026-12-06, a pedido: "o convidar pessoa fica no header e abre modal"): o e-mail,
 * o nome e a permissão, que antes eram um bloco fixo no alto da página de membros. A regra é a mesma do bloco: só
 * quem administra convida, e o banco recusa o resto.
 */
export function InviteDialog({ open, onClose, ...rest }: InviteDialogProps) {
  const mobile = useMediaQuery(MOBILE_QUERY);

  return (
    <Dialog open={open} onClose={onClose} label="Convidar pessoa" size="sm" surface="glass" scrim={mobile} focusOnOpen={!mobile}>
      <InviteForm onClose={onClose} {...rest} />
    </Dialog>
  );
}

function InviteForm({ onClose, organizationId, onInvited }: Omit<InviteDialogProps, "open">) {
  const { toast } = useToast();
  const titleId = useId();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<InvitableRole>("member");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = emailPattern.test(email.trim()) && name.trim().length >= 2;

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!ready || sending) return;
    setSending(true);
    setError(null);
    const result = await callAction(inviteMemberAction({ organizationId, email: email.trim(), name: name.trim(), role }));
    setSending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onInvited(result.data);
    toast({ title: "Convite enviado", description: `Avisamos ${email.trim()} por e-mail.`, tone: "success" });
    onClose();
  };

  useFloatingActionsRegistration({
    primary: { label: sending ? "Enviando" : "Convidar", loading: sending, disabled: !ready, onClick: () => void submit() },
    cancel: { label: "Cancelar", onClick: onClose },
  });

  return (
    <form className={frame.dialog} aria-labelledby={titleId} onSubmit={(event) => void submit(event)}>
      <header className={frame.head}>
        <div className={frame.heading}>
          <Text as="h2" id={titleId} variant="headline" weight="semibold">
            Convidar pessoa
          </Text>
          <Text variant="footnote" tone="secondary">
            Ela recebe o convite por e-mail e entra com a permissão escolhida.
          </Text>
        </div>
        <IconButton label="Fechar" variant="ghost" size="sm" disabled={sending} onClick={onClose}>
          <XIcon />
        </IconButton>
      </header>

      <div className={`${frame.body} ${styles.fields}`}>
        <Field label="E-mail" required error={error ?? undefined} revealError={Boolean(error)}>
          <Input
            type="email"
            value={email}
            placeholder="pessoa@dominio.com"
            autoComplete="off"
            inputMode="email"
            disabled={sending}
            invalid={Boolean(error)}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <Field label="Nome" required>
          <Input type="text" value={name} placeholder="Nome da pessoa" autoComplete="off" maxLength={120} disabled={sending} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="Permissão">
          <Select label="Permissão" options={invitableRoleOptions} value={role} disabled={sending} onChange={setRole} />
        </Field>
        <Text variant="footnote" tone="secondary">
          {roleHints[role]}
        </Text>
      </div>

      <footer className={frame.foot}>
        <Button type="button" variant="ghost" size="sm" radius="md" disabled={sending} onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" radius="md" loading={sending} disabled={!ready}>
          {sending ? "Enviando" : "Convidar"}
        </Button>
      </footer>
    </form>
  );
}
