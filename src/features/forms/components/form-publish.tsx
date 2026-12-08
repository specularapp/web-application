"use client";

import { format, parseISO } from "date-fns";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { CheckList } from "@/components/ui/check-list";
import { DatePicker } from "@/components/ui/date-picker";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Text } from "@/components/ui/text";
import { ProjectMark } from "@/features/projects/components/project-mark";
import type { FormCheck, FormDraft } from "../draft";
import type { IntakeFormClient, IntakeFormProject } from "../summary";
import styles from "./form-builder.module.css";

export type FormPublishProps = {
  draft: FormDraft;
  projects: IntakeFormProject[];
  clients: IntakeFormClient[];
  checks: FormCheck[];
  /** Só depois de tentar publicar os campos obrigatórios mostram o erro. */
  attempted: boolean;
  onDraft: (patch: Partial<FormDraft>) => void;
};

// A segunda etapa do formulário: de que projeto ele é, para quem vai, até quando o link vale e a conferência do
// que falta para publicar. Na coluna de 44rem dos formulários da casa, com o fio de ponta a ponta entre as partes.
export function FormPublish({ draft, projects, clients, checks, attempted, onDraft }: FormPublishProps) {
  const [today] = useState(() => new Date());
  const pending = checks.filter((check) => !check.ok);
  const failed = (id: string) => attempted && checks.some((check) => check.id === id && !check.ok);

  const projectOptions = projects.map((entry) => ({ value: entry.id, label: entry.name, caption: entry.reference, media: <ProjectMark project={{ ...entry, hue: entry.hue as never }} size="sm" /> }));
  const clientOptions = [{ value: "none", label: "Qualquer cliente" }, ...clients.map((client) => ({ value: client.id, label: client.name, caption: client.email ?? undefined, media: <Avatar name={client.name} src={client.avatarUrl ?? undefined} size="xs" /> }))];

  return (
    <div className={styles.scroll}>
      <section className={styles.section} aria-labelledby="formulario-destino">
        <Text as="h2" id="formulario-destino" variant="headline" weight="semibold">
          Destino
        </Text>
        <div className={styles.pair}>
          <Field label="Projeto" required error={failed("project") ? "Escolha o projeto" : undefined} revealError={attempted}>
            <Select label="Projeto" value={draft.projectId || undefined} placeholder="Escolha o projeto" options={projectOptions} searchable onChange={(value) => onDraft({ projectId: String(value) })} />
          </Field>
          <Field label="Cliente">
            <Select label="Cliente" value={draft.clientId ?? "none"} options={clientOptions} searchable onChange={(value) => onDraft({ clientId: value === "none" ? null : String(value) })} />
          </Field>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="formulario-validade">
        <Text as="h2" id="formulario-validade" variant="headline" weight="semibold">
          Validade
        </Text>
        <div className={styles.pair}>
          <Field label="Link válido até" required error={failed("expires") ? "Escolha um dia a partir de hoje" : undefined} revealError={attempted}>
            <DatePicker value={parseISO(draft.expiresAt)} min={today} placeholder="Escolha o dia" onChange={(date) => date && onDraft({ expiresAt: format(date, "yyyy-MM-dd") })} />
          </Field>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="formulario-conferencia">
        <div className={styles.sectionHead}>
          <Text as="h2" id="formulario-conferencia" variant="headline" weight="semibold">
            Conferência
          </Text>
          <Text as="span" variant="footnote" tone="secondary">
            {pending.length === 0 ? "Tudo certo para publicar" : `${pending.length} ${pending.length === 1 ? "ponto para rever" : "pontos para rever"}`}
          </Text>
        </div>
        <CheckList items={checks} />
      </section>
    </div>
  );
}
