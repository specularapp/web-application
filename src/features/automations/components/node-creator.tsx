"use client";

import { ArrowLeftIcon, CaretRightIcon, MagnifyingGlassIcon, XIcon } from "@/components/ui/icon";
import { useEffect, useMemo, useState, type DragEvent, type KeyboardEvent } from "react";
import { Logo } from "@/components/layout/logo";
import { BrandIcon } from "@/components/ui/brand-icon";
import { IconButton } from "@/components/ui/icon-button";
import { Text } from "@/components/ui/text";
import { isSpecular, nodeCatalog, stepGroups, triggerGroups, type NodeGroup } from "../catalog";
import type { NodeKind } from "../summary";
import { NodeGlyph } from "./canvas-node";
import { SpecularMark } from "./specular-mark";
import styles from "./automation-editor.module.css";

/** O tipo de dado que um passo arrastado do leque leva até o quadro. */
export const NODE_DRAG_TYPE = "application/x-specular-node";

export type NodeCreatorProps = {
  open: boolean;
  /** `trigger` pergunta como o fluxo começa; `step`, o que acontece depois. */
  mode: "trigger" | "step";
  onPick: (kind: NodeKind) => void;
  onClose: () => void;
};

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

// O leque de passos no desenho do painel de nós do n8n, conferido ao vivo em 2026-12-06 (a pedido: "aparecer dentro do
// container do fluxo o modal lateral, igual o n8n"): um painel de 24rem preso à direita do quadro, por cima do quadro e
// dos registros, sem escurecer nada. No alto a pergunta ("O que dá início ao fluxo?" com a explicação, ou "O que
// acontece depois?") e a busca com o foco; embaixo os grupos, cada um abrindo a lista dele com voltar. As setas andam
// pela lista (a linha ativa ganha o filete no acento, como lá) e Enter escolhe; Esc fecha, e clicar no quadro também
// (quem escuta é o editor). A busca procura em todos os grupos, por nome e descrição, sem acento. Arrastar um passo
// até o quadro solta no lugar.
export function NodeCreator({ open, mode, onPick, onClose }: NodeCreatorProps) {
  if (!open) return null;
  return <CreatorPanel key={mode} mode={mode} onPick={onPick} onClose={onClose} />;
}

type Row = { type: "group"; group: NodeGroup } | { type: "node"; kind: NodeKind };

function CreatorPanel({ mode, onPick, onClose }: Omit<NodeCreatorProps, "open">) {
  const groups = mode === "trigger" ? triggerGroups : stepGroups;
  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const group = groups.find((entry) => entry.id === groupId) ?? null;

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const rows = useMemo<Row[]>(() => {
    const key = normalize(query.trim());
    if (key) {
      return groups
        .flatMap((entry) => entry.kinds)
        .filter((kind) => normalize(`${nodeCatalog[kind].label} ${nodeCatalog[kind].description}`).includes(key))
        .map((kind) => ({ type: "node", kind }));
    }
    if (group) return group.kinds.map((kind) => ({ type: "node", kind }));
    return groups.map((entry) => ({ type: "group", group: entry }));
  }, [groups, group, query]);

  const choose = (row: Row) => {
    if (row.type === "node") onPick(row.kind);
    else if (row.group.kinds.length === 1) onPick(row.group.kinds[0]);
    else {
      setGroupId(row.group.id);
      setActive(0);
    }
  };

  const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((current) => Math.min(rows.length - 1, current + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => Math.max(0, current - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const row = rows[Math.min(active, rows.length - 1)];
      if (row) choose(row);
    } else if (event.key === "Backspace" && !query && group) {
      setGroupId(null);
      setActive(0);
    }
  };

  const onDragStart = (event: DragEvent<HTMLButtonElement>, kind: NodeKind) => {
    event.dataTransfer.setData(NODE_DRAG_TYPE, kind);
    event.dataTransfer.effectAllowed = "move";
  };

  const title = group && !query ? group.label : mode === "trigger" ? "O que dá início ao fluxo?" : "O que acontece depois?";

  return (
    <aside className={styles.creator} aria-label={title}>
      <header className={styles.creatorHead}>
        <div className={styles.creatorTitleRow}>
          {group && !query && (
            <IconButton
              label="Voltar aos grupos"
              variant="ghost"
              size="sm"
              onClick={() => {
                setGroupId(null);
                setActive(0);
              }}
            >
              <ArrowLeftIcon />
            </IconButton>
          )}
          {group?.logo && !query && <BrandIcon name={group.logo.name} color={!group.logo.mono} className={styles.creatorTitleLogo} />}
          <Text as="h2" variant="headline" weight="semibold" className={styles.creatorTitle}>
            {title}
          </Text>
          <IconButton label="Fechar (Esc)" variant="ghost" size="sm" onClick={onClose}>
            <XIcon />
          </IconButton>
        </div>
        {mode === "trigger" && !group && !query && (
          <Text as="p" variant="footnote" tone="secondary">
            O gatilho é o passo que começa o fluxo.
          </Text>
        )}
        <label className={styles.creatorSearch}>
          <MagnifyingGlassIcon aria-hidden="true" />
          <input
            ref={(element) => element?.focus({ preventScroll: true })}
            type="search"
            value={query}
            placeholder="Buscar passos…"
            aria-label="Buscar passos"
            autoComplete="off"
            spellCheck={false}
            onKeyDown={onSearchKey}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
          />
        </label>
      </header>

      <div className={styles.creatorBody}>
        {rows.length === 0 ? (
          <Text variant="footnote" tone="secondary" className={styles.creatorEmpty}>
            Nenhum passo com esse nome.
          </Text>
        ) : (
          <ul className={styles.creatorList} aria-label={group ? group.label : "Passos"}>
            {rows.map((row, index) => (
              <li key={row.type === "node" ? row.kind : row.group.id}>
                {row.type === "group" ? (
                  <button type="button" className={styles.creatorRow} data-active={index === active || undefined} onMouseEnter={() => setActive(index)} onClick={() => choose(row)}>
                    <span className={styles.creatorIcon} aria-hidden="true">
                      {row.group.specular ? <Logo variant="icon" height={18} label="Specular" /> : row.group.logo ? <BrandIcon name={row.group.logo.name} color={!row.group.logo.mono} /> : <row.group.icon />}
                    </span>
                    <span className={styles.creatorCopy}>
                      <span className={styles.creatorName}>{row.group.label}</span>
                      <span className={styles.creatorDescription}>{row.group.description}</span>
                    </span>
                    {row.group.kinds.length > 1 && <CaretRightIcon aria-hidden="true" className={styles.creatorCaret} />}
                  </button>
                ) : (
                  <button
                    type="button"
                    className={styles.creatorRow}
                    data-active={index === active || undefined}
                    draggable
                    onDragStart={(event) => onDragStart(event, row.kind)}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => choose(row)}
                  >
                    <span className={styles.creatorIcon} aria-hidden="true">
                      <NodeGlyph kind={row.kind} />
                      {isSpecular(row.kind) && <SpecularMark small className={styles.creatorMark} />}
                    </span>
                    <span className={styles.creatorCopy}>
                      <span className={styles.creatorName}>
                        {nodeCatalog[row.kind].label}
                        {nodeCatalog[row.kind].soon && <span className={styles.soonTag}>Em breve</span>}
                      </span>
                      <span className={styles.creatorDescription}>{nodeCatalog[row.kind].description}</span>
                    </span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
