import type { ReactNode } from "react";
import { Topbar } from "@/components/layout/topbar";
import type { AiUsage } from "@/features/ai/summary";
import styles from "./nps.module.css";

/**
 * A moldura de toda tela do NPS: o topo da casa com o nome da página e a prancha embaixo. Com `fill`, a prancha toma a
 * altura que a concha deixa também no celular, como a caixa do WhatsApp: cada coluna rola por conta e o campo do pé
 * fica acima da barra flutuante.
 */
export function NpsScreen({ title, ai, fill = false, children }: { title: string; ai: AiUsage; fill?: boolean; children: ReactNode }) {
  return (
    <div className={styles.screen} data-fill={fill || undefined}>
      <Topbar title={title} ai={ai} />
      {children}
    </div>
  );
}
