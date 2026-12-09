import { EnvelopeSimpleIcon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import styles from "./unsubscribe-view.module.css";

/**
 * O descadastro do e-mail marketing (2026-12-09): um botão para confirmar, sem login, e o aviso de pronto. O provedor
 * de e-mail também pode descadastrar com um clique só, pelo cabeçalho `List-Unsubscribe`, sem passar por aqui.
 */
export function UnsubscribeView({ email, team, done, error, action }: { email: string; team: string; done: boolean; error?: string; action: () => Promise<void> }) {
  return (
    <main className={styles.page}>
      <VisuallyHidden as="h1">Descadastro de e-mails</VisuallyHidden>
      {done ? (
        <EmptyState icon={EnvelopeSimpleIcon} title="Pronto, você saiu da lista" description={`${email} não recebe mais os e-mails de ${team}. Se foi engano, fale com a equipe.`} />
      ) : (
        <EmptyState icon={EnvelopeSimpleIcon} title="Parar de receber estes e-mails?" description={`${email} deixa de receber as campanhas de ${team}. Mensagens de projetos e cobranças continuam chegando.`}>
          <form action={action}>
            <Button type="submit">Confirmar descadastro</Button>
          </form>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
        </EmptyState>
      )}
    </main>
  );
}
