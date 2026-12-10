"use client";

import { ArrowCounterClockwiseIcon, CardsIcon, CheckCircleIcon, TableIcon, UsersThreeIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import type { Route } from "next";
import { useMemo, useState } from "react";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, DataTableEmptyValue, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Text } from "@/components/ui/text";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { applyPattern } from "@/lib/masks";
import { slugify } from "@/lib/utils/slug";
import type { IntakeForm, IntakeFormSubmission } from "../summary";
import styles from "./form-responses-screen.module.css";

type Question = IntakeForm["questions"][number];

const sentAt = (value: string) => format(parseISO(value), "d 'de' MMMM 'de' yyyy 'às' HH:mm", { locale: ptBR });
const sentAtShort = (value: string) => format(parseISO(value), "dd/MM/yyyy HH:mm", { locale: ptBR });

function answerText(question: Question | undefined, answer: string | string[]) {
  if (Array.isArray(answer)) return answer.join(", ");
  if (question?.type === "phone") return applyPattern("phone", answer);
  if (question?.type === "date") return format(parseISO(answer), "dd/MM/yyyy");
  return answer;
}

/**
 * As respostas de um formulário (2026-12-10, a pedido de cartões e tabela em toda lista): a busca por quem respondeu
 * ou pelo que respondeu, e a troca entre os cartões, que mostram cada resposta inteira, e a tabela, com uma coluna por
 * pergunta. A linha da tabela abre a resposta inteira numa janela, com o mesmo corpo do cartão.
 */
export function FormResponsesBoard({ form, submissions }: { form: IntakeForm; submissions: IntakeFormSubmission[] }) {
  const mobile = useMediaQuery(MOBILE_QUERY);
  const [view, setView] = useState<"cards" | "table">("cards");
  const [query, setQuery] = useState("");
  const [opened, setOpened] = useState<IntakeFormSubmission | null>(null);
  const asTable = view === "table" && !mobile;
  const term = slugify(query, 120);
  const questions = useMemo(() => new Map(form.questions.map((question) => [question.id, question])), [form.questions]);

  const nameOf = (submission: IntakeFormSubmission) => submission.respondentName || submission.client?.name || submission.respondentEmail || `Resposta ${submissions.length - submissions.indexOf(submission)}`;
  const answersOf = (submission: IntakeFormSubmission) => Object.entries(submission.answers).filter(([questionId]) => questions.has(questionId));

  const rows = useMemo(
    () =>
      submissions.filter((submission) => {
        if (!term) return true;
        const answers = Object.values(submission.answers).map((answer) => (Array.isArray(answer) ? answer.join(" ") : answer));
        return slugify([submission.respondentName, submission.client?.name, submission.respondentEmail, submission.respondentPhone, ...answers].filter(Boolean).join(" "), 2000).includes(term);
      }),
    [submissions, term],
  );

  const body = (submission: IntakeFormSubmission) => (
    <>
      <div className={styles.contact}>
        {submission.respondentEmail && <span>{submission.respondentEmail}</span>}
        {submission.respondentPhone && <span>{applyPattern("phone", submission.respondentPhone)}</span>}
      </div>
      <dl className={styles.answers}>
        {answersOf(submission).map(([questionId, answer]) => (
          <div key={questionId}>
            <dt>{questions.get(questionId)?.label}</dt>
            <dd>{answerText(questions.get(questionId), answer)}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.consent}>
        <CheckCircleIcon weight="fill" />
        <div>
          <strong>Consentimento registrado</strong>
          <span>{submission.consentText}</span>
          <small>{sentAt(submission.consentedAt)}</small>
        </div>
      </div>
    </>
  );

  const columns: DataTableColumn<IntakeFormSubmission>[] = [
    {
      id: "respondent",
      header: "Quem respondeu",
      width: "16rem",
      sortable: true,
      sortValue: (submission) => nameOf(submission),
      cell: (submission) => (
        <DataTableTitle
          title={nameOf(submission)}
          caption={submission.respondentEmail || (submission.respondentPhone ? applyPattern("phone", submission.respondentPhone) : undefined)}
          media={<Avatar name={nameOf(submission)} src={submission.client?.avatarUrl ?? undefined} size="xs" />}
          onClick={() => setOpened(submission)}
        />
      ),
    },
    ...form.questions.map(
      (question, index): DataTableColumn<IntakeFormSubmission> => ({
        id: `question-${question.id}`,
        header: question.label,
        width: "14rem",
        hideBelow: index === 0 ? undefined : index < 3 ? "md" : "lg",
        cell: (submission) => {
          const answer = submission.answers[question.id];
          if (answer === undefined || (Array.isArray(answer) ? answer.length === 0 : answer === "")) return <DataTableEmptyValue />;
          const text = answerText(question, answer);
          return (
            <Text as="span" variant="footnote" tone="secondary" truncate title={text}>
              {text}
            </Text>
          );
        },
      }),
    ),
    { id: "sent", header: "Enviada em", sortable: true, sortValue: (submission) => submission.createdAt, cell: (submission) => <Badge tone="neutral" size="sm">{sentAtShort(submission.createdAt)}</Badge> },
  ];

  const empty =
    submissions.length === 0 ? (
      <EmptyState icon={UsersThreeIcon} title="Nenhuma resposta ainda" description="Quando alguém enviar o formulário, as respostas e o consentimento aparecerão aqui.">
        <Button href={`/formularios/${form.id}` as Route} size="sm" radius="md">
          Abrir formulário
        </Button>
      </EmptyState>
    ) : (
      <EmptyState icon={UsersThreeIcon} title="Nenhuma resposta encontrada" description="Nada bateu com a busca. Tente outro nome, e-mail ou palavra da resposta.">
        <Button variant="outline" size="sm" radius="md" iconStart={<ArrowCounterClockwiseIcon />} onClick={() => setQuery("")}>
          Limpar busca
        </Button>
      </EmptyState>
    );

  return (
    <>
      <div className={styles.toolbar}>
        <PageToolbar
          search={{ value: query, onChange: setQuery, placeholder: "Buscar por nome, contato ou resposta", label: "Buscar respostas" }}
          view={{ value: view, onChange: (next) => setView(next === "table" ? "table" : "cards"), label: "Jeito de ver as respostas", options: [{ value: "cards", label: "Cartões", icon: <CardsIcon /> }, { value: "table", label: "Tabela", icon: <TableIcon /> }] }}
        />
      </div>

      {asTable ? (
        <div className={styles.table}>
          <DataTable label={`Respostas de ${form.title}`} rows={rows} rowKey={(submission) => submission.id} columns={columns} onRowClick={setOpened} empty={empty} />
        </div>
      ) : rows.length === 0 ? (
        empty
      ) : (
        <div className={styles.list}>
          {rows.map((submission) => (
            <Card
              key={submission.id}
              as="article"
              title={nameOf(submission)}
              icon={<Avatar name={nameOf(submission)} src={submission.client?.avatarUrl ?? undefined} size="sm" />}
              action={
                <span title={sentAt(submission.createdAt)}>
                  <Badge tone="neutral" size="sm">
                    {sentAtShort(submission.createdAt)}
                  </Badge>
                </span>
              }
            >
              {body(submission)}
            </Card>
          ))}
        </div>
      )}

      {opened && (
        <Dialog open onClose={() => setOpened(null)} label={`Resposta de ${nameOf(opened)}`} size="md" surface="solid">
          <DialogHeader title={nameOf(opened)} description={`Enviada em ${sentAt(opened.createdAt)}`} onClose={() => setOpened(null)} />
          <div className={styles.dialogBody}>{body(opened)}</div>
        </Dialog>
      )}
    </>
  );
}
