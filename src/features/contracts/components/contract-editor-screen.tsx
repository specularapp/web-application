"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { Topbar } from "@/components/layout/topbar";
import type { AiUsage } from "@/features/ai/summary";
import type { ContractLookups } from "../service";
import type { Contract } from "../summary";
import { ContractEditor } from "./contract-editor";
import styles from "./contract-page.module.css";

/**
 * O editor do rascunho em página própria (2026-12-07, a pedido), em duas etapas: as informações e o documento, com as
 * ações de cada uma no topo da casa. Sair volta para a lista; criar (no rascunho que acabou de nascer) ou salvar abre a
 * ficha do contrato, de onde ele é enviado para assinatura.
 */
export function ContractEditorScreen({ contract, lookups, aiAvailable, ai, isNew = false }: { contract: Contract; lookups: ContractLookups; aiAvailable: boolean; ai: AiUsage; /** O rascunho acabou de nascer: a ação é Criar. */ isNew?: boolean }) {
  const router = useRouter();

  return (
    <div className={styles.screen}>
      <Topbar title={isNew ? "Novo contrato" : `Editar ${contract.title}`} ai={ai} />
      <ContractEditor
        key={contract.id}
        contract={contract}
        lookups={lookups}
        aiAvailable={aiAvailable}
        isNew={isNew}
        onLeave={() => router.push("/contratos")}
        onCreated={(saved) => router.push(`/contratos/${saved.id}` as Route)}
      />
    </div>
  );
}
