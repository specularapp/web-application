import { EnvelopeSimpleIcon } from "@/components/ui/icon";
import { BrandIcon } from "@/components/ui/brand-icon";
import { flowChannels } from "../flow-catalog";
import type { FlowChannel } from "../types";
import styles from "./flows-board.module.css";

/* As logos reais dos canais que têm marca na casa; o e-mail não tem marca, e fica com o envelope. */
const channelLogos: Partial<Record<FlowChannel, string>> = { instagram: "networks/instagram", whatsapp: "networks/whatsapp" };

/**
 * O selo de um canal do fluxo com a logo real (2026-12-06, a pedido: "use a logo real nos badges"): Instagram e
 * WhatsApp com a marca colorida, o e-mail com o envelope no tom dele. `compact` mostra só a logo, com o nome na dica.
 */
export function ChannelBadge({ channel, compact = false }: { channel: FlowChannel; compact?: boolean }) {
  const logo = channelLogos[channel];
  const { label } = flowChannels[channel];
  return (
    <span className={styles.channel} data-compact={compact || undefined} title={compact ? label : undefined} aria-label={compact ? label : undefined}>
      {logo ? <BrandIcon name={logo} color className={styles.channelLogo} /> : <EnvelopeSimpleIcon weight="fill" aria-hidden="true" className={styles.channelMail} />}
      {!compact && label}
    </span>
  );
}
