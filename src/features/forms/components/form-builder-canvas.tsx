"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/ui/icon";
import type { ReactNode } from "react";
import { BuilderBlock, BuilderDropLine } from "@/components/ui/builder";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { IconButton } from "@/components/ui/icon-button";
import { pageQuestions, questionNumber, type FormDraft } from "../draft";
import type { IntakeFormProject, IntakeQuestion } from "../summary";
import styles from "./form-builder.module.css";
import { FormFrame, FormIntro, FormSuccess, PublicQuestion } from "./public-form";
import pub from "./public-form.module.css";

/** O que está selecionado no construtor: uma pergunta, a capa, o fim (consentimento e botão) ou a confirmação. */
export type FormSelection = { kind: "question"; id: string } | { kind: "cover" } | { kind: "ending" } | { kind: "success" } | null;

/** O que o palco mostra: uma página de perguntas ou a tela de depois do envio. */
export type FormView = number | "success";

export type FormOrganization = { name: string; logoUrl: string | null; bannerUrl?: string | null; website?: string | null; email?: string | null };

export type FormCanvasEditing = {
  selection: FormSelection;
  /** A posição, na página à vista, onde o que está sendo arrastado vai cair. */
  target: number | null;
  dragging: boolean;
  onSelect: (selection: FormSelection) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
};

export type FormCanvasProps = {
  draft: FormDraft;
  project: IntakeFormProject | null;
  organization: FormOrganization;
  view: FormView;
  onView: (view: FormView) => void;
  /** Com ele o formulário vira o palco do construtor; sem ele é só a leitura, como o cliente vê. */
  editing?: FormCanvasEditing;
};

const noop = () => undefined;

/** O conteúdo de verdade, parado: é a mesma peça de quem responde, sem receber foco nem clique. */
function Still({ children }: { children: ReactNode }) {
  return <div inert>{children}</div>;
}

function QuestionPreview({ question, number }: { question: IntakeQuestion; number: number }) {
  return (
    <Still>
      <PublicQuestion question={{ ...question, label: question.label || "Pergunta sem texto" }} number={number} value={undefined} focus={false} onChange={noop} onEnter={noop} />
    </Still>
  );
}

function QuestionBlock({ question, number, index, editing }: { question: IntakeQuestion; number: number; index: number; editing: FormCanvasEditing }) {
  const { setNodeRef: dragRef, listeners, attributes, isDragging } = useDraggable({ id: `question:${question.id}`, data: { type: "question", id: question.id, label: `Pergunta ${number}` } });
  const { setNodeRef: dropRef } = useDroppable({ id: `drop-question:${question.id}`, data: { index } });
  const selected = editing.selection?.kind === "question" && editing.selection.id === question.id;

  return (
    <BuilderBlock
      ref={dropRef}
      tag={`Pergunta ${number}`}
      selected={selected}
      dragging={isDragging}
      onSelect={() => editing.onSelect({ kind: "question", id: question.id })}
      handle={{ ref: dragRef, ...listeners, ...attributes }}
      onDuplicate={() => editing.onDuplicate(question.id)}
      onRemove={() => editing.onRemove(question.id)}
    >
      <QuestionPreview question={question} number={number} />
    </BuilderBlock>
  );
}

function QuestionList({ draft, page, editing }: { draft: FormDraft; page: number; editing: FormCanvasEditing }) {
  const questions = pageQuestions(draft, page);
  const { setNodeRef } = useDroppable({ id: "drop-page", data: { index: questions.length } });
  const here = editing.target;

  return (
    <div ref={setNodeRef} className={pub.questions} data-dragging={editing.dragging || undefined}>
      {questions.map((question, index) => (
        <div key={question.id} className={styles.slot}>
          {here === index && <BuilderDropLine />}
          <QuestionBlock question={question} number={questionNumber(draft, question.id)} index={index} editing={editing} />
        </div>
      ))}
      {here === questions.length && <BuilderDropLine label={questions.length === 0 ? "Solte aqui" : undefined} />}
      {questions.length === 0 && here === null && <p className={styles.emptyPage}>Página vazia. Arraste um campo do painel ou clique nele para adicionar.</p>}
    </div>
  );
}

// O formulário como o cliente vê, com a mesma moldura e as mesmas peças da página pública. No construtor, a
// capa, cada pergunta, o fim e a confirmação viram blocos selecionáveis e as perguntas se arrastam; na leitura,
// é só o formulário, com as setas de página funcionando. Nada aqui recebe resposta.
export function FormCanvas({ draft, project, organization, view, onView, editing }: FormCanvasProps) {
  const pages = draft.pageCount;
  const success = view === "success";
  const page = success ? pages - 1 : Math.min(view, pages - 1);
  const last = page === pages - 1;
  const questions = pageQuestions(draft, page);

  const ending = (
    <Still>
      <div className={styles.ending}>
        <div className={pub.consent}>
          <Checkbox checked={false} onChange={noop}>
            {draft.consentText || "Texto de consentimento"}
          </Checkbox>
          <p>O texto aceito e a data da concordância serão registrados junto das respostas.</p>
        </div>
        <div className={pub.primaryAction}>
          <Button size="md" radius="md">
            {draft.submitLabel || "Enviar"}
          </Button>
        </div>
      </div>
    </Still>
  );

  const intro = (
    <FormIntro
      as="h2"
      counter={`${page + 1} de ${pages}`}
      title={draft.title || "Formulário sem título"}
      caption={project ? `${project.name}, ${project.reference}` : "Escolha um projeto"}
      description={page === 0 ? draft.description || (editing ? "Escreva a introdução do formulário" : undefined) : undefined}
    />
  );

  return (
    <FormFrame
      embedded
      hue={project?.hue ?? "blue"}
      progress={success ? 100 : ((page + 1) / pages) * 100}
      organization={organization}
      footer={
        <div className={pub.pageActions}>
          <IconButton label="Página anterior" size="sm" variant="outline" disabled={!success && page === 0} onClick={() => onView(success ? pages - 1 : page - 1)}>
            <ArrowLeftIcon />
          </IconButton>
          <IconButton label={last ? "Tela de depois do envio" : "Próxima página"} size="sm" variant="outline" disabled={success} onClick={() => onView(last ? "success" : page + 1)}>
            <ArrowRightIcon />
          </IconButton>
        </div>
      }
    >
      {success ? (
        editing ? (
          <BuilderBlock tag="Confirmação" selected={editing.selection?.kind === "success"} onSelect={() => editing.onSelect({ kind: "success" })}>
            <Still>
              <FormSuccess as="h2" title={draft.successTitle || "Título da confirmação"} message={draft.successMessage || "Mensagem da confirmação"} organization={organization} />
            </Still>
          </BuilderBlock>
        ) : (
          <FormSuccess as="h2" title={draft.successTitle} message={draft.successMessage} organization={organization} />
        )
      ) : (
        <div className={pub.form}>
          {editing && page === 0 ? (
            <BuilderBlock tag="Capa" selected={editing.selection?.kind === "cover"} onSelect={() => editing.onSelect({ kind: "cover" })}>
              {intro}
            </BuilderBlock>
          ) : (
            intro
          )}

          {editing ? (
            <QuestionList draft={draft} page={page} editing={editing} />
          ) : (
            <div className={pub.questions}>
              {questions.map((question) => (
                <QuestionPreview key={question.id} question={question} number={questionNumber(draft, question.id)} />
              ))}
            </div>
          )}

          {last ? (
            editing ? (
              <BuilderBlock tag="Envio" selected={editing.selection?.kind === "ending"} onSelect={() => editing.onSelect({ kind: "ending" })}>
                {ending}
              </BuilderBlock>
            ) : (
              ending
            )
          ) : (
            <Still>
              <div className={pub.primaryAction}>
                <Button size="md" radius="md" iconEnd={<ArrowRightIcon />}>
                  Continuar
                </Button>
              </div>
            </Still>
          )}
        </div>
      )}
    </FormFrame>
  );
}
