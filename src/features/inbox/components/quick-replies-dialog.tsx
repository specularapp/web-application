"use client";

import { LightningIcon, PencilSimpleIcon, PlusIcon, TrashIcon } from "@/components/ui/icon";
import { useState } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Text } from "@/components/ui/text";
import { Textarea } from "@/components/ui/textarea";
import { callAction } from "@/lib/action";
import { slugify } from "@/lib/utils/slug";
import { deleteQuickReplyAction, saveQuickReplyAction } from "../actions";
import type { QuickReply } from "../types";
import styles from "./dialogs.module.css";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Draft = { id: string | null; shortcut: string; title: string; text: string };
const blank: Draft = { id: null, shortcut: "", title: "", text: "" };

/**
 * As respostas rápidas da equipe (2026-12-09): a lista com o atalho de cada uma e o formulário de criar ou editar.
 * Enquanto a equipe não salva nenhuma, a lista mostra as de partida, e salvar uma delas a torna da equipe.
 */
export function QuickRepliesDialog({ open, replies, onClose }: { open: boolean; replies: QuickReply[]; onClose: () => void }) {
  const { toast } = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const own = replies.filter((reply) => UUID.test(reply.id));
  const starters = own.length === 0;

  const edit = (reply: QuickReply | null) => {
    setError("");
    setDraft(reply ? { id: UUID.test(reply.id) ? reply.id : null, shortcut: reply.shortcut, title: reply.title, text: reply.text } : blank);
  };

  const save = async () => {
    if (!draft) return;
    setPending(true);
    const result = await callAction(saveQuickReplyAction({ ...draft, shortcut: slugify(draft.shortcut || draft.title, 30) }));
    setPending(false);
    if (!result.ok) return setError(result.error);
    setDraft(null);
    toast({ title: "Resposta salva", description: `Digite /${slugify(draft.shortcut || draft.title, 30)} no campo da conversa.`, tone: "success", feedback: false });
  };

  const remove = async (reply: QuickReply) => {
    const result = await callAction(deleteQuickReplyAction({ id: reply.id }));
    if (!result.ok) return toast({ title: "Não deu para excluir", description: result.error, tone: "danger" });
    toast({ title: "Resposta excluída", description: reply.title, tone: "neutral", feedback: false });
  };

  const close = () => {
    setDraft(null);
    onClose();
  };

  return (
    <Dialog open={open} onClose={close} label="Respostas rápidas" size="md" surface="solid">
      <DialogHeader title={draft ? (draft.id ? "Editar resposta" : "Nova resposta") : "Respostas rápidas"} description={draft ? "O atalho chama a resposta com / no campo da conversa" : "Textos prontos para responder em um toque"} before={<LightningIcon weight="duotone" aria-hidden="true" />} onClose={close} />
      {draft ? (
        <>
          <div className={styles.body}>
            <div className={styles.form}>
              <Field label="Título" required>
                <Input value={draft.title} maxLength={60} placeholder="Pedido de orçamento" onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
              </Field>
              <Field label="Atalho">
                <Input value={draft.shortcut} maxLength={30} placeholder={slugify(draft.title, 30) || "orcamento"} onChange={(event) => setDraft({ ...draft, shortcut: event.target.value })} />
              </Field>
              <Field label="Resposta" required>
                <Textarea rows={5} value={draft.text} maxLength={1000} onChange={(event) => setDraft({ ...draft, text: event.target.value })} />
              </Field>
              <Text variant="footnote" tone="secondary">
                No atalho, só letras sem acento, números e hífen. Na resposta, {"{nome}"} vira o primeiro nome do contato.
              </Text>
              {error && (
                <Text variant="footnote" tone="danger" role="alert">
                  {error}
                </Text>
              )}
            </div>
          </div>
          <DialogFooter mobile="always">
            <Button variant="ghost" onClick={() => setDraft(null)}>
              Voltar
            </Button>
            <Button loading={pending} disabled={!draft.title.trim() || !draft.text.trim()} onClick={() => void save()}>
              Salvar resposta
            </Button>
          </DialogFooter>
        </>
      ) : (
        <>
          <div className={styles.body}>
            {starters && (
              <Text variant="footnote" tone="secondary">
                Estas são as respostas de partida. Edite uma para ela virar da equipe, ou crie as suas.
              </Text>
            )}
            {replies.length === 0 ? (
              <EmptyState icon={LightningIcon} size="sm" title="Nenhuma resposta ainda" description="Crie a primeira para responder em um toque." />
            ) : (
              <ul className={styles.choices}>
                {replies.map((reply) => (
                  <li key={reply.id} className={`${styles.choice} ${styles.replyRow}`}>
                    <div className={styles.choiceHead}>
                      <Text as="span" variant="subheadline" weight="semibold" className={styles.replyTitle}>
                        {reply.title}
                      </Text>
                      <Kbd>/{reply.shortcut}</Kbd>
                      <IconButton label={`Editar ${reply.title}`} variant="ghost" size="sm" onClick={() => edit(reply)}>
                        <PencilSimpleIcon />
                      </IconButton>
                      {UUID.test(reply.id) && (
                        <IconButton label={`Excluir ${reply.title}`} variant="ghost" size="sm" onClick={() => void remove(reply)}>
                          <TrashIcon />
                        </IconButton>
                      )}
                    </div>
                    <Text variant="footnote" tone="secondary" className={styles.choiceBody}>
                      {reply.text}
                    </Text>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <DialogFooter mobile="always">
            <Button variant="ghost" onClick={close}>
              Fechar
            </Button>
            <Button iconStart={<PlusIcon />} onClick={() => edit(null)}>
              Nova resposta
            </Button>
          </DialogFooter>
        </>
      )}
    </Dialog>
  );
}
