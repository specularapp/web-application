import type { ReactNode } from "react";
import { Topbar } from "@/components/layout/topbar";
import styles from "./whatsapp.module.css";

/* A moldura das telas do módulo do WhatsApp, na receita das do NPS: o topo da casa (que dá o `h1`) e a prancha com a
   lista. Server Component; quem tem estado é a prancha de cada tela. */
export function WhatsappScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={styles.screen}>
      <Topbar title={title} />
      <div className={styles.board}>{children}</div>
    </div>
  );
}
