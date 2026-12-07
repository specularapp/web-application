import { VisuallyHidden } from "@/components/ui/visually-hidden";
import type { ChannelId } from "../channels";
import type { InboxSample } from "../types";
import { ChannelInbox } from "./channel-inbox";
import styles from "./inbox-screen.module.css";

export type InboxScreenProps = {
  channel: ChannelId;
  /** O nome do canal, para o `h1` da voz. */
  title: string;
  sample: InboxSample;
  /** O canal está conectado na Meta e a caixa é a de verdade. */
  live?: boolean;
};

/**
 * A tela de um canal de mensagens inteira: só a caixa de entrada, de ponta a ponta, sem o topo padrão (2026-10-26, a
 * pedido: "tire esse header, não tem necessidade nessa página"), como a da Le Ange; o `h1` segue para o leitor de tela.
 * Server Component: quem tem estado é a caixa. Com o canal conectado na Meta ela lê o banco (`live`); sem conexão, os
 * dados de exemplo, montados pela página para o servidor e o navegador desenharem as mesmas datas.
 */
export function InboxScreen({ channel, title, sample, live = false }: InboxScreenProps) {
  return (
    <div className={styles.page}>
      <VisuallyHidden as="h1">{title}</VisuallyHidden>
      <ChannelInbox channel={channel} sample={sample} live={live} />
    </div>
  );
}
