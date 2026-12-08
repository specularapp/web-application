"use client";

import { XIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { Topbar } from "@/components/layout/topbar";
import type { AiUsage } from "@/features/ai/summary";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { Chooser } from "./new-contract-dialog";
import styles from "./contract-page.module.css";

/**
 * Criar um contrato em página própria (2026-12-07, a pedido), no lugar da janela sobre a lista: a escolha de como
 * começar (o PDF que já existe, um modelo pronto ou a folha em branco) numa coluna no meio, com o Cancelar no topo da
 * casa. Escolhido o caminho, o rascunho nasce e a pessoa segue para o editor dele.
 */
export function NewContractScreen({ clientId, ai }: { clientId?: string; ai: AiUsage }) {
  const router = useRouter();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const workingRef = useRef(false);
  const leave = () => {
    if (!workingRef.current) router.push("/contratos");
  };

  return (
    <div className={styles.screen}>
      <Topbar title="Novo contrato" ai={ai} />
      {!mobile && (
        <HeaderSlot position="action">
          <HeaderAction variant="secondary" label="Cancelar" icon={XIcon} onClick={leave} />
        </HeaderSlot>
      )}
      <div className={styles.scroll}>
        <div className={styles.page}>
          <section className={styles.section} aria-label="Novo contrato">
            <div className={styles.chooser}>
              <Chooser page onClose={leave} clientId={clientId} workingRef={workingRef} onCreated={(id) => router.push(`/contratos/${id}/editar?novo=1` as Route)} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
