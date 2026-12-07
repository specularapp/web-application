"use client";

import { DotsThreeIcon } from "@/components/ui/icon";
import type { Route } from "next";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { formatCount, formatRate, formatWhen, ratio } from "../email-catalog";
import { flowStatuses, flowTriggers, summarizeFlow } from "../flow-catalog";
import type { Flow } from "../types";
import { ChannelBadge } from "./channel-badge";
import styles from "./flows-board.module.css";

export type FlowCardProps = {
  flow: Flow;
  href: Route;
  menu: DropdownSection[];
  onToggle: (on: boolean) => void;
};

// O fluxo em cartão (2026-12-06, a pedido: "no fluxo quero visualização em card e tabela"): em cima, as logos dos
// canais, a situação e o interruptor de pôr no ar; o nome, o que dispara e a pasta; os números dos últimos 30 dias
// (entraram, sucesso com a barrinha, mensagens) e, no pé, quem criou, quando mudou e o leque. O cartão inteiro abre o
// construtor; o interruptor e o leque não.
export function FlowCard({ flow, href, menu, onToggle }: FlowCardProps) {
  const summary = summarizeFlow(flow);
  const trigger = summary.triggers[0];
  const share = flow.entered ? ratio(flow.completed, flow.entered) : 0;
  const status = flowStatuses[flow.status];

  return (
    <article className={styles.card}>
      <Link href={href} className={styles.cardLink} aria-label={`Abrir ${flow.name} no construtor`} />
      <header className={styles.cardHead}>
        <span className={styles.channels}>
          {summary.channels.length === 0 ? <Badge size="sm">Sem canal</Badge> : summary.channels.map((channel) => <ChannelBadge key={channel} channel={channel} compact />)}
        </span>
        <span className={styles.cardStatus}>
          <Badge tone={status.tone} size="sm">
            {status.label}
          </Badge>
          {flow.status !== "draft" && <Switch size="sm" checked={flow.status === "live"} onChange={(event) => onToggle(event.target.checked)} aria-label={`${flow.status === "live" ? "Pausar" : "Pôr no ar"} ${flow.name}`} />}
        </span>
      </header>

      <div className={styles.cardCopy}>
        <Text as="h3" variant="subheadline" weight="semibold" truncate>
          {flow.name}
        </Text>
        <Text as="p" variant="caption1" tone="secondary" truncate>
          {trigger ? flowTriggers[trigger].label : "Sem gatilho"} · {flow.folder}
        </Text>
      </div>

      <dl className={styles.cardStats}>
        <div>
          <dt>Entraram</dt>
          <dd>{formatCount(flow.entered)}</dd>
        </div>
        <div>
          <dt>Sucesso</dt>
          <dd>
            {flow.entered ? (
              <span className={styles.success} data-level={share >= 75 ? "alto" : share >= 50 ? "medio" : "baixo"}>
                <span className={styles.successBar} aria-hidden="true">
                  <i style={{ width: `${share}%` }} />
                </span>
                {formatRate(flow.completed, flow.entered)}
              </span>
            ) : (
              "—"
            )}
          </dd>
        </div>
        <div>
          <dt>Mensagens</dt>
          <dd>{formatCount(summary.sent)}</dd>
        </div>
      </dl>

      <footer className={styles.cardFoot}>
        <span className={styles.person}>
          <Avatar name={flow.createdBy} size="xs" aria-hidden="true" />
          <Text as="span" variant="caption1" tone="secondary" truncate>
            {flow.createdBy.split(" ")[0]} · {formatWhen(flow.updatedAt)}
          </Text>
        </span>
        <DropdownMenu label={`Ações de ${flow.name}`} triggerLabel={`Mais ações de ${flow.name}`} icon={<DotsThreeIcon />} size="sm" searchable={false} sections={menu} />
      </footer>
    </article>
  );
}
