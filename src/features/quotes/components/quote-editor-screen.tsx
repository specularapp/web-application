"use client";

import { useRouter } from "next/navigation";
import { Topbar } from "@/components/layout/topbar";
import type { AiUsage } from "@/features/ai/summary";
import { QuoteEditor, type QuoteEditorProps, type QuotePrefill } from "./quote-editor";
import styles from "./quote-editor-screen.module.css";

export type QuoteEditorScreenProps = Pick<QuoteEditorProps, "clients" | "catalog" | "issuer" | "owner" | "nextNumber"> & {
  /** O orçamento aberto para editar; ausente é um novo. */
  quote?: QuoteEditorProps["quote"];
  prefill?: QuotePrefill;
  ai: AiUsage;
};

/**
 * Gerar e editar um orçamento em página própria (2026-12-07, a pedido: "a parte de criar um novo igual ao que temos
 * em criar novo projeto, sem o preview" e "o salvar no header, o link também, dentro de uma subpágina"), na moldura do
 * editor de projeto: o topo da casa com as ações e o editor no modo página tomando o resto. Sair volta para a lista;
 * gerar um novo também, e salvar o que já existe fica na página, com o que o servidor devolveu.
 */
export function QuoteEditorScreen({ ai, prefill, quote, ...data }: QuoteEditorScreenProps) {
  const router = useRouter();

  return (
    <div className={styles.screen}>
      <Topbar title={quote ? quote.number : "Novo orçamento"} ai={ai} />
      <QuoteEditor
        {...data}
        quote={quote}
        prefill={prefill}
        layout="page"
        onLeave={() => router.push("/orcamentos")}
        onSaved={() => (quote ? router.refresh() : router.push("/orcamentos"))}
      />
    </div>
  );
}
