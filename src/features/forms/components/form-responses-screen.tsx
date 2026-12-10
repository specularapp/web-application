import { ArrowLeftIcon, EyeIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { Topbar } from "@/components/layout/topbar";
import { Button } from "@/components/ui/button";
import type { AiUsage } from "@/features/ai/summary";
import type { IntakeForm, IntakeFormSubmission } from "../summary";
import { FormResponsesBoard } from "./form-responses-board";
import styles from "./form-responses-screen.module.css";

export function FormResponsesScreen({ form, submissions, ai }: { form: IntakeForm; submissions: IntakeFormSubmission[]; ai: AiUsage }) {
  return (
    <div className={styles.screen}>
      <Topbar title={form.title} ai={ai} />
      <main className={styles.main}>
        <header className={styles.head}>
          <div>
            <span>{form.reference}</span>
            <h2>Respostas</h2>
            <p>{submissions.length} {submissions.length === 1 ? "envio recebido" : "envios recebidos"}</p>
          </div>
          <div className={styles.actions}>
            <Button href="/formularios" variant="ghost" size="sm" radius="md" iconStart={<ArrowLeftIcon />}>Formulários</Button>
            <Button href={`/formularios/${form.id}` as Route} variant="outline" size="sm" radius="md" iconStart={<EyeIcon />}>Formulário</Button>
          </div>
        </header>

        <FormResponsesBoard form={form} submissions={submissions} />
      </main>
    </div>
  );
}
