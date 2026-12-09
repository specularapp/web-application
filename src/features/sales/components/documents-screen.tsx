import { Topbar } from "@/components/layout/topbar";
import styles from "@/features/quotes/components/quotes-screen.module.css";
import type { DocumentKindId, DocumentsData } from "../types";
import { DocumentsBoard } from "./documents-board";

export type DocumentsScreenProps = {
  kind: DocumentKindId;
  data: DocumentsData;
};

/* A tela de pedidos ou de notas, na moldura da de orçamentos: o `h1` da casa e a prancha tomando o resto. Server
   Component: quem tem estado é a prancha. */
export function DocumentsScreen({ kind, data }: DocumentsScreenProps) {
  return (
    <div className={styles.screen}>
      <Topbar />
      <DocumentsBoard kind={kind} data={data} />
    </div>
  );
}
