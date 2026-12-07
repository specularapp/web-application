"use client";

import { EnvelopeSimpleIcon, MagnifyingGlassIcon, XIcon } from "@/components/ui/icon";
import { useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";
import { BrandIcon } from "@/components/ui/brand-icon";
import { IconButton } from "@/components/ui/icon-button";
import { Text } from "@/components/ui/text";
import { flowChannels, flowGroupLabels, flowSteps, type FlowStepGroup } from "../flow-catalog";
import type { FlowChannel, FlowStepKind } from "../types";
import { stepIcons } from "./icons";
import styles from "./flow-workspace.module.css";

export type FlowStepChoice = { kind: FlowStepKind; channel?: FlowChannel };

type Choice = FlowStepChoice & { group: FlowStepGroup; label: string; description: string; hue: string };

const channelLogos: Partial<Record<FlowChannel, string>> = { instagram: "networks/instagram", whatsapp: "networks/whatsapp" };

const choices: Choice[] = [
  ...(["instagram", "whatsapp", "email"] as FlowChannel[]).map((channel) => ({
    kind: "message" as const,
    channel,
    group: "content" as const,
    label: `Mensagem no ${flowChannels[channel].label}`,
    description: channel === "email" ? "Assunto e texto, sem botões." : "Balões, botões e espera de resposta.",
    hue: flowChannels[channel].hue,
  })),
  ...(["input", "ai", "actions", "condition", "randomizer", "delay", "jump"] as FlowStepKind[]).map((kind) => ({ kind, group: flowSteps[kind].group, label: flowSteps[kind].label, description: flowSteps[kind].description, hue: flowSteps[kind].hue })),
];

const groups: FlowStepGroup[] = ["content", "ai", "logic"];

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export type FlowStepCreatorProps = {
  open: boolean;
  /** Quando vem de uma saída, o passo novo já nasce ligado a ela. */
  linked: boolean;
  onPick: (choice: FlowStepChoice) => void;
  onClose: () => void;
};

// O painel de passos do construtor de fluxo no mesmo jeito do leque da Automação (2026-12-06, a pedido: "dentro do
// fluxo, deixe igual temos na automação"): preso à direita da área do quadro, por cima, sem escurecer; a pergunta no
// alto, a busca com o foco e os grupos (Conteúdo, IA e Lógica). As mensagens levam a logo real do canal. Setas e
// Enter escolhem, Esc fecha, e clicar no quadro também (quem escuta é o construtor).
export function FlowStepCreator({ open, ...props }: FlowStepCreatorProps) {
  if (!open) return null;
  return <CreatorPanel {...props} />;
}

function CreatorPanel({ linked, onPick, onClose }: Omit<FlowStepCreatorProps, "open">) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const visible = useMemo(() => {
    const key = normalize(query.trim());
    return key ? choices.filter((choice) => normalize(`${choice.label} ${choice.description}`).includes(key)) : choices;
  }, [query]);

  const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => Math.min(visible.length - 1, Math.max(0, current + (event.key === "ArrowDown" ? 1 : -1))));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const choice = visible[Math.min(active, visible.length - 1)];
      if (choice) onPick({ kind: choice.kind, channel: choice.channel });
    }
  };

  const title = linked ? "O que acontece depois?" : "Adicionar passo";

  return (
    <aside className={styles.creator} aria-label={title}>
      <header className={styles.creatorHead}>
        <div className={styles.creatorTitleRow}>
          <Text as="h2" variant="headline" weight="semibold" className={styles.creatorTitle}>
            {title}
          </Text>
          <IconButton label="Fechar (Esc)" variant="ghost" size="sm" onClick={onClose}>
            <XIcon />
          </IconButton>
        </div>
        <Text as="p" variant="footnote" tone="secondary">
          {linked ? "O passo já nasce ligado à saída de onde você veio." : "O passo aparece no meio do quadro."}
        </Text>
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
        {visible.length === 0 ? (
          <Text variant="footnote" tone="secondary" className={styles.creatorEmpty}>
            Nenhum passo com esse nome.
          </Text>
        ) : (
          groups.map((group) => {
            const list = visible.filter((choice) => choice.group === group);
            if (list.length === 0) return null;
            return (
              <section key={group} aria-label={flowGroupLabels[group]}>
                <h3 className={styles.creatorGroup}>{flowGroupLabels[group]}</h3>
                <ul className={styles.creatorList}>
                  {list.map((choice) => {
                    const index = visible.indexOf(choice);
                    const Glyph = stepIcons[choice.kind];
                    const logo = choice.channel ? channelLogos[choice.channel] : undefined;
                    return (
                      <li key={`${choice.kind}-${choice.channel ?? ""}`}>
                        <button
                          type="button"
                          className={styles.creatorRow}
                          data-active={index === active || undefined}
                          style={{ "--hue": choice.hue } as CSSProperties}
                          onMouseEnter={() => setActive(index)}
                          onClick={() => onPick({ kind: choice.kind, channel: choice.channel })}
                        >
                          <span className={styles.creatorIcon} aria-hidden="true">
                            {logo ? <BrandIcon name={logo} color /> : choice.channel === "email" ? <EnvelopeSimpleIcon weight="fill" /> : <Glyph weight="fill" />}
                          </span>
                          <span className={styles.creatorCopy}>
                            <span className={styles.creatorName}>{choice.label}</span>
                            <span className={styles.creatorDescription}>{choice.description}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </aside>
  );
}
