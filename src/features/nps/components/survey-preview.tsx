"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import styled from "@emotion/styled";
import { ArrowClockwiseIcon, CheckCircleIcon, LockKeyIcon, QuotesIcon, StarIcon, WhatsappLogoIcon } from "@/components/ui/icon";
import { useState, type CSSProperties, type ReactNode } from "react";
import { TeamBrand, type TeamBrandOrganization } from "@/components/layout/team-brand";
import { BuilderBlock, BuilderDropLine } from "@/components/ui/builder";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fillSurveyText, groupLabels, groupOf } from "../labels";
import type { Answer, NpsGroup, Question, Survey } from "../types";
import styles from "./survey-preview.module.css";

const SAMPLE = { name: "Helena Prado", project: "Rebranding Atelier Prado" };
const starWords = ["Ruim", "Regular", "Bom", "Muito bom", "Excelente"];

const text = (value: string) => fillSurveyText(value, SAMPLE);

const visibleTo = (question: Question, group: NpsGroup | null) => question.showTo.length === 0 || (group !== null && question.showTo.includes(group));


/* As peças que respondem ao toque dentro da pesquisa: a escala de 0 a 10, as estrelas e as alternativas. */
const ScaleButton = styled.button`
  display: grid;
  place-items: center;
  min-width: 0;
  aspect-ratio: 1;
  padding: 0;
  font-family: var(--font-body);
  font-size: var(--text-footnote);
  font-weight: var(--weight-semibold);
  color: var(--color-label);
  cursor: pointer;
  background-color: transparent;
  border: 0.0375rem solid var(--color-border);
  border-radius: var(--radius-sm);
  transition:
    background-color var(--duration-fast) var(--ease-standard),
    color var(--duration-fast) var(--ease-standard);

  @media (hover: hover) {
    &:hover {
      background-color: var(--color-fill-quaternary);
    }
  }

  &[aria-pressed="true"] {
    color: var(--color-on-accent);
    background-color: var(--accent);
    border-color: var(--accent);
  }

  &:focus-visible {
    outline: 0.125rem solid var(--color-focus);
    outline-offset: 0.125rem;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const StarButton = styled.button`
  display: inline-grid;
  place-items: center;
  width: 2.25rem;
  height: 2.25rem;
  padding: 0;
  color: var(--color-fill);
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: var(--radius-sm);

  & svg {
    width: 1.75rem;
    height: 1.75rem;
  }

  &[data-on] {
    color: var(--sys-yellow);
  }

  &:focus-visible {
    outline: 0.125rem solid var(--color-focus);
    outline-offset: 0.125rem;
  }
`;

const OptionButton = styled.button`
  display: flex;
  gap: var(--space-2);
  align-items: center;
  width: 100%;
  min-height: var(--touch-target);
  padding: var(--space-2) var(--space-3);
  font-family: var(--font-body);
  font-size: var(--text-subheadline);
  color: var(--color-label);
  text-align: start;
  cursor: pointer;
  background-color: transparent;
  border: 0.0375rem solid var(--color-border);
  border-radius: var(--radius-md);

  &::before {
    flex-shrink: 0;
    width: 0.875rem;
    height: 0.875rem;
    content: "";
    border: 0.09375rem solid var(--color-label-tertiary);
    border-radius: var(--option-mark, var(--radius-full));
  }

  &[aria-pressed="true"] {
    border-color: var(--accent);
  }

  &[aria-pressed="true"]::before {
    background-color: var(--accent);
    border-color: var(--accent);
  }

  &:focus-visible {
    outline: 0.125rem solid var(--color-focus);
    outline-offset: 0.125rem;
  }
`;

export type SurveyPreviewScreen = "form" | NpsGroup;

/** O que está selecionado no construtor: uma pergunta, a saudação ou o agradecimento da faixa à vista. */
export type SurveySelection = { kind: "question"; id: string } | { kind: "intro" } | { kind: "thanks" } | null;

export type SurveyPageEditing = {
  selection: SurveySelection;
  /** A posição onde o que está sendo arrastado vai cair. */
  target: number | null;
  onSelect: (selection: SurveySelection) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
};

const noop = () => undefined;

type FieldProps = { question: Question; value: Answer | undefined; onChange: (value: Answer) => void };

/** Uma pergunta como o cliente vê: o enunciado, a explicação e o controle do tipo dela. */
function QuestionField({ question, value, onChange }: FieldProps) {
  return (
    <>
      <p className={styles.questionTitle}>
        {text(question.title) || "Pergunta sem enunciado"}
        {question.required && question.kind !== "nps" && <span className={styles.required}> *</span>}
      </p>
      {question.help && <p className={styles.help}>{text(question.help)}</p>}
      {question.kind === "nps" && (
        <>
          <div className={styles.scale}>
            {Array.from({ length: 11 }, (_, score) => (
              <ScaleButton key={score} type="button" aria-pressed={value === score} aria-label={`Nota ${score}`} onClick={() => onChange(score)}>
                {score}
              </ScaleButton>
            ))}
          </div>
          <span className={styles.scaleLegend} aria-hidden="true">
            <span>Nada provável</span>
            <span>Muito provável</span>
          </span>
        </>
      )}
      {question.kind === "stars" && (
        <div className={styles.stars}>
          {starWords.map((word, star) => {
            const current = typeof value === "number" ? value : 0;
            return (
              <StarButton key={word} type="button" data-on={star < current || undefined} aria-pressed={current === star + 1} aria-label={`${star + 1} de 5, ${word}`} onClick={() => onChange(star + 1)}>
                <StarIcon weight="fill" />
              </StarButton>
            );
          })}
          {typeof value === "number" && <span className={styles.starWord}>{starWords[value - 1]}</span>}
        </div>
      )}
      {(question.kind === "choice" || question.kind === "multiple") && (
        <div className={styles.options} style={question.kind === "multiple" ? ({ "--option-mark": "var(--radius-xs)" } as CSSProperties) : undefined}>
          {question.options.map((option, index) => {
            const on = question.kind === "multiple" ? Array.isArray(value) && value.includes(option) : value === option;
            return (
              <OptionButton
                key={index}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  if (question.kind === "choice") return onChange(option);
                  const list = Array.isArray(value) ? value : [];
                  onChange(on ? list.filter((item) => item !== option) : [...list, option]);
                }}
              >
                {option || "Alternativa sem texto"}
              </OptionButton>
            );
          })}
        </div>
      )}
      {question.kind === "yesNo" && (
        <div className={styles.yesNo}>
          {[true, false].map((answer) => (
            <OptionButton key={String(answer)} type="button" aria-pressed={value === answer} onClick={() => onChange(answer)}>
              {answer ? "Sim" : "Não"}
            </OptionButton>
          ))}
        </div>
      )}
      {question.kind === "text" && <Textarea rows={3} aria-label={text(question.title)} placeholder="Escreva aqui" value={typeof value === "string" ? value : ""} onChange={(event) => onChange(event.target.value)} />}
    </>
  );
}

const questionTag = (question: Question, number: number) => (question.showTo.length > 0 ? `Pergunta ${number}, só ${question.showTo.map((group) => groupLabels[group].plural.toLowerCase()).join(" e ")}` : `Pergunta ${number}`);

function QuestionBlock({ question, number, index, editing }: { question: Question; number: number; index: number; editing: SurveyPageEditing }) {
  const locked = question.kind === "nps";
  const { setNodeRef: dragRef, listeners, attributes, isDragging } = useDraggable({ id: `question:${question.id}`, disabled: locked, data: { type: "question", id: question.id, label: `Pergunta ${number}` } });
  const { setNodeRef: dropRef } = useDroppable({ id: `drop-question:${question.id}`, data: { index } });
  const selected = editing.selection?.kind === "question" && editing.selection.id === question.id;

  return (
    <BuilderBlock
      ref={dropRef}
      tag={questionTag(question, number)}
      selected={selected}
      dragging={isDragging}
      onSelect={() => editing.onSelect({ kind: "question", id: question.id })}
      handle={locked ? undefined : { ref: dragRef, ...listeners, ...attributes }}
      onDuplicate={locked ? undefined : () => editing.onDuplicate(question.id)}
      onRemove={locked ? undefined : () => editing.onRemove(question.id)}
    >
      <section className={styles.question} inert>
        <QuestionField question={question} value={undefined} onChange={noop} />
      </section>
    </BuilderBlock>
  );
}

function QuestionSlots({ survey, editing }: { survey: Survey; editing: SurveyPageEditing }) {
  const { setNodeRef } = useDroppable({ id: "drop-end", data: { index: survey.questions.length } });
  return (
    <div ref={setNodeRef} className={styles.questions}>
      {survey.questions.map((question, index) => (
        <div key={question.id} className={styles.slot}>
          {editing.target === index && <BuilderDropLine />}
          <QuestionBlock question={question} number={index + 1} index={index} editing={editing} />
        </div>
      ))}
      {editing.target === survey.questions.length && <BuilderDropLine label={survey.questions.length === 0 ? "Solte aqui" : undefined} />}
      {survey.questions.length === 0 && editing.target === null && <p className={styles.empty}>Sem perguntas. Comece pela nota de 0 a 10, no painel.</p>}
    </div>
  );
}

export type SurveyPageProps = {
  survey: Survey;
  screen: SurveyPreviewScreen;
  onScreen: (screen: SurveyPreviewScreen) => void;
  /** A equipe que assina a pesquisa, no topo. */
  organization: TeamBrandOrganization;
  /** Com ele a pesquisa vira o palco do construtor; sem ele dá para responder, e nada é gravado. */
  editing?: SurveyPageEditing;
  /** A resposta de verdade, na página do cliente: os nomes da saudação e o envio, que devolve o erro ou nada. */
  live?: SurveyPageLive;
};

export type SurveyPageLive = {
  values: { name: string | null; project: string | null };
  /** No link aberto a pessoa pode dizer quem é; no link pessoal ela já é conhecida. */
  askIdentity: boolean;
  onSubmit: (answers: Record<string, Answer>, identity: { name: string; email: string }) => Promise<string | undefined>;
};

// A pesquisa como o cliente vê, para caber dentro do aparelho da casa: o progresso na cor de destaque, a
// identidade da equipe (banner e logo ao centro, como no formulário), a saudação, as perguntas e, ao enviar, o agradecimento da faixa. No construtor a saudação, cada
// pergunta e o agradecimento viram blocos selecionáveis, e todas as perguntas ficam à vista, com a faixa de quem
// as vê na etiqueta. Fora dele dá para responder e sentir o caminho do cliente: as perguntas de cada faixa só
// aparecem depois da nota, e nada é gravado.
export function SurveyPage({ survey, screen, onScreen, organization, editing, live }: SurveyPageProps) {
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [identity, setIdentity] = useState({ name: "", email: "" });
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState("");
  const fill = (value: string) => fillSurveyText(value, live ? live.values : SAMPLE);
  const scoreQuestion = survey.questions.find((question) => question.kind === "nps");
  const score = scoreQuestion && typeof answers[scoreQuestion.id] === "number" ? (answers[scoreQuestion.id] as number) : null;
  const group = score === null ? null : groupOf(score);
  const shown = survey.questions.filter((question) => question.kind === "nps" || visibleTo(question, group));
  const answered = shown.filter((question) => answers[question.id] !== undefined && answers[question.id] !== "").length;
  const progress = screen !== "form" ? 100 : editing ? 0 : shown.length > 0 ? (answered / shown.length) * 100 : 0;
  const set = (id: string, value: Answer) => {
    setFailure("");
    setAnswers((current) => ({ ...current, [id]: value }));
  };
  const submit = async () => {
    if (!group) return;
    if (!live) return onScreen(group);
    setSending(true);
    const error = await live.onSubmit(answers, identity);
    setSending(false);
    if (error) return setFailure(error);
    onScreen(group);
  };
  const restart = () => {
    setAnswers({});
    onScreen("form");
  };

  const intro: ReactNode = (
    <div className={styles.opening}>
      <p className={styles.eyebrow}>{survey.name || "Pesquisa sem nome"}</p>
      <p className={styles.intro}>{fill(survey.intro) || (editing ? "Escreva a saudação" : "")}</p>
    </div>
  );

  const thanks: ReactNode = screen !== "form" && (
    <>
      <CheckCircleIcon weight="fill" aria-hidden="true" className={styles.thanksIcon} />
      <p className={styles.thanksTitle}>{fill(survey.thanks[screen].title) || "Agradecimento sem título"}</p>
      <p className={styles.thanksText}>{fill(survey.thanks[screen].text)}</p>
      {!live && ((screen === "promoter" && survey.testimonial) || screen === "detractor") && (
        <div className={styles.thanksActions} inert>
          {screen === "promoter" ? (
            <Button fullWidth radius="md" iconStart={<QuotesIcon />} background="var(--accent)" foreground="var(--color-on-accent)">
              Deixar um depoimento
            </Button>
          ) : (
            <Button fullWidth radius="md" variant="outline" iconStart={<WhatsappLogoIcon />}>
              Falar agora pelo WhatsApp
            </Button>
          )}
        </div>
      )}
    </>
  );

  return (
    <div className={styles.page} style={{ "--accent": survey.accent } as CSSProperties}>
      <div className={styles.progress} aria-hidden="true">
        <span style={{ width: `${progress}%` }} />
      </div>
      <TeamBrand organization={organization} />
      {!editing && !live && (
        <span className={styles.restart}>
          <IconButton label="Recomeçar a pesquisa" variant="secondary" size="sm" onClick={restart}>
            <ArrowClockwiseIcon />
          </IconButton>
        </span>
      )}

      <div className={styles.stage}>
        {screen === "form" ? (
          <div className={styles.body}>
            {editing ? (
              <BuilderBlock tag="Saudação" selected={editing.selection?.kind === "intro"} onSelect={() => editing.onSelect({ kind: "intro" })}>
                {intro}
              </BuilderBlock>
            ) : (
              intro
            )}
            {editing ? (
              <QuestionSlots survey={survey} editing={editing} />
            ) : (
              <div className={styles.questions}>
                {shown.length === 0 && <p className={styles.empty}>Adicione uma pergunta para ver como ela aparece.</p>}
                {shown.map((question, index) => (
                  <section key={question.id} className={styles.question} aria-label={`Pergunta ${index + 1}`}>
                    <QuestionField question={question} value={answers[question.id]} onChange={(value) => set(question.id, value)} />
                  </section>
                ))}
              </div>
            )}
            {live?.askIdentity && (
              <div className={styles.questions}>
                <Field label="Seu nome">
                  <Input value={identity.name} maxLength={160} autoComplete="name" onChange={(event) => setIdentity((current) => ({ ...current, name: event.target.value }))} />
                </Field>
                <Field label="Seu e-mail">
                  <Input type="email" value={identity.email} maxLength={254} autoComplete="email" onChange={(event) => setIdentity((current) => ({ ...current, email: event.target.value }))} />
                </Field>
              </div>
            )}
            <div inert={Boolean(editing)}>
              <Button fullWidth radius="md" disabled={!editing && score === null} loading={sending} background="var(--accent)" foreground="var(--color-on-accent)" onClick={() => void submit()}>
                {!editing && score === null ? "Escolha uma nota para enviar" : "Enviar resposta"}
              </Button>
              {failure && (
                <p className={styles.failure} role="alert">
                  {failure}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className={styles.thanks}>
            {editing ? (
              <BuilderBlock tag={`Agradecimento, ${groupLabels[screen].plural.toLowerCase()}`} selected={editing.selection?.kind === "thanks"} onSelect={() => editing.onSelect({ kind: "thanks" })}>
                <div className={styles.thanksBody}>{thanks}</div>
              </BuilderBlock>
            ) : (
              <div className={styles.thanksBody}>
                {thanks}
                {!live && (
                  <Button variant="ghost" size="sm" radius="md" onClick={restart}>
                    Responder de novo
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <footer className={styles.footer}>
        <LockKeyIcon aria-hidden="true" />
        Suas respostas vão só para a equipe
      </footer>
    </div>
  );
}
