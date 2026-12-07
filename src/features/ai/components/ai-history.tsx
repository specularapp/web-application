"use client";

import {
  CaretDownIcon,
  CaretLeftIcon,
  GaugeIcon,
  MagnifyingGlassIcon,
  PencilSimpleIcon,
  PlusIcon,
  PushPinIcon,
  PushPinSlashIcon,
  TrashIcon,
} from "@/components/ui/icon";
import { useState, type ReactNode } from "react";
import { requestCommandPalette } from "@/components/layout/command-palette/trigger";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import { NameDialog } from "@/components/ui/name-dialog";
import { Text } from "@/components/ui/text";
import { Tooltip } from "@/components/ui/tooltip";
import { rounded } from "@/lib/corners";
import { aiHistory, type AiConversation } from "../conversation";
import { aiRemaining } from "../summary";
import { useAiPanel } from "./ai-panel-context";
import { AiUsageDialog } from "./ai-usage-dialog";
import styles from "./ai-history.module.css";

export type AiHistoryProps = {
  /** Escolher uma conversa ou começar outra; fecha a gaveta, quando o histórico está dentro de uma. */
  onPick?: () => void;
  /** Recolher a coluna no computador, ou fechar a gaveta no celular. */
  onHide: () => void;
  /** O nome do botão que esconde o histórico, que muda entre coluna e gaveta. */
  hideLabel: string;
  /** As conversas fixadas no alto. Valem nesta sessão: o banco ainda não guarda a marca. */
  pinned: readonly string[];
  onTogglePin: (id: string) => void;
};

/** Uma seção que recolhe pelo título, como "Fixados" e "Recentes" na lateral do Claude. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className={styles.section}>
      <button type="button" className={styles.sectionHead} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Text as="span" variant="footnote" weight="medium" tone="secondary">
          {title}
        </Text>
        <CaretDownIcon aria-hidden="true" className={styles.sectionCaret} />
      </button>
      {open && children}
    </section>
  );
}

/**
 * O histórico de conversas do SpeculAI no desenho da lateral do Claude, que o print pediu (2026-12-06, a pedido: "seja
 * fiel, de forma que faça sentido"): no alto o recolher e o nome; as ações em linhas com glifo (Nova
 * conversa em destaque, Buscar, que abre a busca grande da casa, e Uso da IA com o saldo num selo); e as seções Fixadas e
 * Recentes, que recolhem pelo título, com as conversas em texto solto que esmaece na ponta. A conta não entra no pé,
 * porque a concha já tem o menu dela.
 */
export function AiHistory({ onPick, onHide, hideLabel, pinned, onTogglePin }: AiHistoryProps) {
  const panel = useAiPanel();
  const [renaming, setRenaming] = useState<AiConversation | null>(null);
  const [removing, setRemoving] = useState<AiConversation | null>(null);
  const [usageOpen, setUsageOpen] = useState(false);

  if (!panel) return null;

  const conversations = panel.conversations;
  const flat = (list: readonly AiConversation[]) => aiHistory(list).flatMap((group) => group.conversations);
  const fixedFound = flat(conversations.filter((conversation) => pinned.includes(conversation.id)));
  const recent = flat(conversations.filter((conversation) => !pinned.includes(conversation.id)));
  const usage = panel.data?.usage;

  const menuOf = (conversation: AiConversation): DropdownSection[] => {
    const isPinned = pinned.includes(conversation.id);
    return [
      {
        id: "conversa",
        items: [
          { id: "renomear", label: "Renomear", icon: PencilSimpleIcon, onSelect: () => setRenaming(conversation) },
          {
            id: "fixar",
            label: isPinned ? "Desafixar" : "Fixar no alto",
            icon: isPinned ? PushPinSlashIcon : PushPinIcon,
            onSelect: () => onTogglePin(conversation.id),
          },
        ],
      },
      {
        id: "remover",
        items: [{ id: "excluir", label: "Excluir", icon: TrashIcon, tone: "danger", onSelect: () => setRemoving(conversation) }],
      },
    ];
  };

  const row = (conversation: AiConversation) => {
    const current = conversation.id === panel.currentId;
    return (
      <li key={conversation.id} className={styles.item} data-current={current || undefined} {...rounded("md")}>
        <button
          type="button"
          className={styles.open}
          aria-current={current ? "page" : undefined}
          title={conversation.title}
          onClick={() => {
            panel.resume(conversation.id);
            onPick?.();
          }}
        >
          {pinned.includes(conversation.id) && <PushPinIcon aria-hidden="true" className={styles.pin} />}
          <Text as="span" variant="subheadline" weight={current ? "medium" : "regular"} className={styles.title}>
            {conversation.title}
          </Text>
        </button>
        <span className={styles.menu}>
          <DropdownMenu label={"Ações de " + conversation.title} triggerLabel={"Abrir ações de " + conversation.title} sections={menuOf(conversation)} size="sm" searchable={false} />
        </span>
      </li>
    );
  };

  return (
    <div className={styles.history}>
      <div className={styles.brand}>
        <Tooltip content={hideLabel} align="start">
          <IconButton label={hideLabel} variant="ghost" size="sm" radius="md" onClick={onHide}>
            <CaretLeftIcon />
          </IconButton>
        </Tooltip>
        <Text as="span" variant="headline" weight="semibold" className={styles.brandName}>
          SpeculAI
        </Text>
      </div>

      <nav className={styles.actions} aria-label="Ações do SpeculAI">
        <button
          type="button"
          className={styles.action}
          onClick={() => {
            panel.reset();
            onPick?.();
          }}
          {...rounded("lg")}
        >
          <PlusIcon aria-hidden="true" />
          <Text as="span" variant="subheadline">
            Nova conversa
          </Text>
        </button>
        {/* O Buscar abre a busca grande da casa, a mesma do topo, que acha as conversas do SpeculAI junto com
            páginas e registros. */}
        <button
          type="button"
          className={styles.action}
          onClick={() => {
            onPick?.();
            requestCommandPalette();
          }}
          {...rounded("lg")}
        >
          <MagnifyingGlassIcon aria-hidden="true" />
          <Text as="span" variant="subheadline">
            Buscar
          </Text>
        </button>
        {usage && (
          <button type="button" className={styles.action} onClick={() => setUsageOpen(true)} title={`${aiRemaining(usage)} de ${usage.limit} ações de IA disponíveis neste ciclo`} {...rounded("lg")}>
            <GaugeIcon aria-hidden="true" />
            <Text as="span" variant="subheadline">
              Uso da IA
            </Text>
            <Text as="span" variant="caption1" weight="medium" tone="secondary" numeric className={styles.actionBadge} {...rounded("sm")}>
              {aiRemaining(usage)} restantes
            </Text>
          </button>
        )}
      </nav>

      <div className={styles.list}>
        {fixedFound.length > 0 && (
          <Section title="Fixadas">
            <ul className={styles.items}>{fixedFound.map(row)}</ul>
          </Section>
        )}
        {recent.length > 0 && (
          <Section title="Recentes">
            <ul className={styles.items}>{recent.map(row)}</ul>
          </Section>
        )}
        {/* Sem conversa nenhuma, Recentes não fica vazio (2026-12-06, a pedido): a primeira linha é o convite para
            conversar, no desenho de uma conversa, marcada enquanto a tela está na abertura. */}
        {fixedFound.length === 0 && recent.length === 0 && (
          <Section title="Recentes">
            <ul className={styles.items}>
              <li className={styles.item} data-current={panel.messages.length === 0 || undefined} {...rounded("md")}>
                <button
                  type="button"
                  className={styles.open}
                  onClick={() => {
                    panel.reset();
                    onPick?.();
                  }}
                >
                  <Text as="span" variant="subheadline" weight={panel.messages.length === 0 ? "medium" : "regular"} className={styles.title}>
                    Conversar agora
                  </Text>
                </button>
              </li>
            </ul>
          </Section>
        )}
      </div>

      {usage && <AiUsageDialog usage={usage} open={usageOpen} onClose={() => setUsageOpen(false)} />}

      <NameDialog
        open={renaming !== null}
        onClose={() => setRenaming(null)}
        title="Renomear conversa"
        label="Nome da conversa"
        initialValue={renaming?.title ?? ""}
        maxLength={80}
        confirmLabel="Salvar"
        onSubmit={(title) => {
          if (renaming) panel.rename(renaming.id, title);
          setRenaming(null);
          return Promise.resolve(undefined);
        }}
      />

      <ConfirmDialog
        open={removing !== null}
        title="Excluir esta conversa?"
        description={removing ? `"${removing.title}" sai do histórico e não tem volta.` : ""}
        confirmLabel="Excluir"
        tone="danger"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) panel.remove(removing.id);
          setRemoving(null);
        }}
      />
    </div>
  );
}
