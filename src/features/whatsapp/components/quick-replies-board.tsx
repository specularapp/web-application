"use client";

import { useRef, useState, type FormEvent } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { CardsIcon, CheckIcon, CopySimpleIcon, LightningIcon, NotePencilIcon, PlusIcon, TableIcon, TextAaIcon, TrashIcon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Text } from "@/components/ui/text";
import { Textarea } from "@/components/ui/textarea";
import { deleteQuickReplyAction, saveQuickReplyAction } from "@/features/inbox/actions";
import type { QuickReply } from "@/features/inbox/types";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { callAction } from "@/lib/action";
import { randomId } from "@/lib/utils/id";
import { slugify } from "@/lib/utils/slug";
import styles from "./whatsapp.module.css";

/* O atalho aceita letras sem acento, números e hífen: o que a pessoa digita já sai nesse formato. */
const shortcutOf = (value: string) => slugify(value, 30);

type Opened = { key: string; reply: QuickReply | null; suggestion: boolean };

type QuickRepliesBoardProps = {
  /** As respostas que a equipe salvou. */
  replies: QuickReply[];
  /** As respostas de partida, enquanto a equipe não salvou nenhuma: valem nas conversas, e aqui viram ponto de partida. */
  suggestions: QuickReply[];
};

/**
 * As respostas rápidas da equipe em página própria (2026-12-14, a pedido: "assim como temos a página de modelos,
 * termos uma página de respostas rápidas"), no molde da página de modelos: a busca, a tabela e os cartões, e a
 * janela de criar e editar. São as mesmas respostas que o raio do campo de uma conversa oferece, no WhatsApp e no
 * Instagram. Sem nenhuma salva, a tela mostra as de partida como sugestão: salvar uma delas a torna da equipe.
 */
export function QuickRepliesBoard({ replies, suggestions }: QuickRepliesBoardProps) {
  const mobile = useMediaQuery(MOBILE_QUERY);
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"table" | "cards">("table");
  const [opened, setOpened] = useState<Opened | null>(null);

  const suggesting = replies.length === 0 && suggestions.length > 0;
  const all = suggesting ? suggestions : replies;
  const term = slugify(query, 80);
  const rows = term ? all.filter((reply) => slugify(`${reply.title} ${reply.shortcut} ${reply.text}`, 1200).includes(term)) : all;
  const asTable = view === "table" && !mobile;

  const open = (reply: QuickReply | null) => setOpened({ key: reply?.id ?? `nova-${randomId()}`, reply, suggestion: suggesting && reply !== null });

  const copy = async (reply: QuickReply) => {
    try {
      await navigator.clipboard.writeText(reply.text);
      toast({ title: "Texto copiado", description: reply.title, tone: "success" });
    } catch {
      toast({ title: "Não deu para copiar", description: "Abra a resposta e copie o texto por lá.", tone: "warning" });
    }
  };

  const menu = (reply: QuickReply) => (
    <DropdownMenu
      label={`Ações de ${reply.title}`}
      triggerLabel={`Abrir ações de ${reply.title}`}
      size="sm"
      searchable={false}
      sections={[
        {
          id: "actions",
          items: [
            { id: "open", label: suggesting ? "Usar esta sugestão" : "Editar resposta", icon: NotePencilIcon, onSelect: () => open(reply) },
            { id: "copy", label: "Copiar o texto", icon: CopySimpleIcon, onSelect: () => void copy(reply) },
          ],
        },
      ]}
    />
  );

  const columns: DataTableColumn<QuickReply>[] = [
    { id: "title", header: "Resposta", width: "16rem", sortable: true, sortValue: (reply) => reply.title, cell: (reply) => <DataTableTitle title={reply.title} caption={suggesting ? "Sugestão" : undefined} onClick={() => open(reply)} /> },
    { id: "shortcut", header: "Atalho", width: "10rem", sortable: true, sortValue: (reply) => reply.shortcut, cell: (reply) => <Badge size="sm" icon={<LightningIcon />}>/{reply.shortcut}</Badge> },
    { id: "text", header: "Texto", hideBelow: "md", cell: (reply) => <Text as="span" variant="footnote" tone="secondary" truncate>{reply.text}</Text> },
  ];

  const empty = (
    <EmptyState
      icon={LightningIcon}
      title={term ? "Nenhuma resposta encontrada" : "Nenhuma resposta rápida ainda"}
      description={term ? "Tente outro título, atalho ou trecho do texto." : "Guarde aqui os textos que a equipe repete todo dia. Na conversa, o atalho com / chama a resposta."}
    >
      {term ? (
        <Button variant="outline" size="sm" radius="md" onClick={() => setQuery("")}>
          Limpar busca
        </Button>
      ) : (
        <Button size="sm" radius="md" iconStart={<PlusIcon />} onClick={() => open(null)}>
          Criar resposta
        </Button>
      )}
    </EmptyState>
  );

  return (
    <>
      <PageToolbar
        search={{ value: query, onChange: setQuery, placeholder: "Buscar por título, atalho ou texto", label: "Buscar respostas rápidas" }}
        view={{
          value: view,
          onChange: (next) => setView(next === "cards" ? "cards" : "table"),
          label: "Jeito de ver as respostas",
          options: [
            { value: "table", label: "Tabela", icon: <TableIcon /> },
            { value: "cards", label: "Cartões", icon: <CardsIcon /> },
          ],
        }}
        action={<HeaderAction label="Nova resposta" onClick={() => open(null)} />}
      />

      {suggesting && (
        <p className={styles.notice} role="status">
          A equipe ainda não salvou respostas, então as conversas usam estas quatro de partida. Abra uma para ajustar e salvar como sua, ou crie do zero.
        </p>
      )}

      {asTable ? (
        <DataTable label="Respostas rápidas" rows={rows} rowKey={(reply) => reply.id} columns={columns} onRowClick={open} actions={menu} empty={empty} />
      ) : rows.length === 0 ? (
        empty
      ) : (
        <ul className={styles.grid}>
          {rows.map((reply) => (
            <li key={reply.id}>
              <Card as="article" flush title={reply.title} icon={<span className={styles.swatch}><LightningIcon weight="fill" /></span>} action={menu(reply)}>
                <button type="button" className={styles.cardButton} onClick={() => open(reply)} aria-label={`Abrir ${reply.title}`}>
                  <span className={styles.sentence}>{reply.text}</span>
                  <span className={styles.foot}>
                    <span className={styles.count}>/{reply.shortcut}</span>
                    {suggesting && <Badge size="sm">Sugestão</Badge>}
                  </span>
                </button>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {opened && <QuickReplyWindow key={opened.key} reply={opened.reply} suggestion={opened.suggestion} onClose={() => setOpened(null)} />}
    </>
  );
}

/* Criar e editar na janela em segmentos da casa, como o modelo: o título, o atalho e o texto, e o apagar no leque. */
function QuickReplyWindow({ reply, suggestion, onClose }: { reply: QuickReply | null; suggestion: boolean; onClose: () => void }) {
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const [title, setTitle] = useState(reply?.title ?? "");
  const [shortcut, setShortcut] = useState(reply?.shortcut ?? "");
  const [text, setText] = useState(reply?.text ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  /* A sugestão ainda não é da equipe: salvar cria uma resposta nova a partir dela. */
  const saved = reply !== null && !suggestion;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await callAction(saveQuickReplyAction({ id: saved ? reply.id : null, title, shortcut, text }));
    setBusy(false);
    if (!result.ok) {
      setError({ message: result.error, field: "field" in result ? result.field : undefined });
      return;
    }
    toast({ title: saved ? "Resposta salva" : "Resposta criada", description: `Na conversa, /${shortcutOf(shortcut)} chama este texto.`, tone: "success" });
    onClose();
  };

  const remove = async () => {
    if (!saved) return;
    setBusy(true);
    const result = await callAction(deleteQuickReplyAction({ id: reply.id }));
    setBusy(false);
    if (!result.ok) {
      setError({ message: result.error });
      return;
    }
    toast({ title: "Resposta apagada", description: reply.title, tone: "success" });
    onClose();
  };

  const floating: FloatingActions = {
    primary: { label: saved ? "Salvar" : "Criar resposta", icon: <CheckIcon weight="bold" />, loading: busy, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: onClose },
  };
  const errorOf = (field: string) => (error?.field === field ? error.message : undefined);

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      closeDisabled={busy}
      eyebrow="Resposta rápida"
      title={saved ? reply.title : "Nova resposta"}
      formRef={form}
      floating={floating}
      onSubmit={submit}
      identity={
        <WindowIdentity
          media={<LightningIcon aria-hidden="true" />}
          title={title || "Resposta sem título"}
          pills={<WindowPill icon={LightningIcon}>{shortcut ? `/${shortcut}` : "Sem atalho"}</WindowPill>}
          lines={[{ icon: TextAaIcon, label: `${text.length} de 1000 caracteres` }]}
        />
      }
      segments={[
        {
          id: "reply",
          label: "Resposta",
          icon: NotePencilIcon,
          content: (
            <WindowForm>
              <WindowFormSection title="Resposta">
                <Field label="Título" required revealError error={errorOf("title")}>
                  <Input type="text" value={title} maxLength={60} placeholder="Saudação" disabled={busy} onChange={(change) => setTitle(change.target.value)} />
                </Field>
                <Field label="Atalho" required revealError error={errorOf("shortcut")}>
                  <Input type="text" value={shortcut} maxLength={30} placeholder="oi" disabled={busy} onChange={(change) => setShortcut(shortcutOf(change.target.value))} />
                </Field>
                <Field label="Texto" required revealError error={errorOf("text")}>
                  <Textarea rows={6} value={text} maxLength={1000} placeholder="Oi, {nome}! Como posso ajudar?" disabled={busy} onChange={(change) => setText(change.target.value)} />
                </Field>
                <Text variant="footnote" tone="tertiary">
                  No texto, {"{nome}"} vira o primeiro nome do contato da conversa.
                </Text>
              </WindowFormSection>
            </WindowForm>
          ),
        },
      ]}
      actions={saved ? [{ label: "Apagar resposta", icon: TrashIcon, tone: "danger", disabled: busy, onClick: () => void remove() }] : undefined}
      footer={
        <>
          {error && !error.field && <WindowFormAlert>{error.message}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={busy} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={busy}>
            {saved ? "Salvar" : "Criar resposta"}
          </Button>
        </>
      }
    />
  );
}
