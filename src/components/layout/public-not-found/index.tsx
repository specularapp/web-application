import { EmptyState } from "@/components/ui/empty-state";
import { FileDashedIcon } from "@/components/ui/icon";
import styles from "./public-not-found.module.css";

/**
 * O que um link público mostra quando não abre mais (2026-12-07, do relato "tentando abrir o contrato na web e não
 * aparece nada"): o contrato com o convite vencido ou cancelado, o orçamento, a cobrança ou a aprovação que saíram do
 * ar e o endereço incompleto caem todos no "não encontrado", que era uma página em branco. Aqui a pessoa lê o que
 * pode ter acontecido e o que fazer, sem que a página diga qual dos casos é, para não revelar nada a quem não tem o
 * link certo.
 */
export function PublicNotFound() {
  return (
    <main className={styles.page}>
      <EmptyState
        icon={FileDashedIcon}
        title="Este link não está mais disponível"
        description="O documento pode ter sido cancelado, o prazo do convite pode ter vencido ou o endereço chegou incompleto. Peça um link novo a quem enviou."
      />
    </main>
  );
}
