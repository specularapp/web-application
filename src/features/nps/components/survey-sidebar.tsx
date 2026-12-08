"use client";

import { useDraggable } from "@dnd-kit/core";
import { CheckSquareIcon, GaugeIcon, PlusIcon, RadioButtonIcon, SquaresFourIcon, StackIcon, StarIcon, TextAlignLeftIcon, ThumbsUpIcon, TrashIcon, type Icon } from "@/components/ui/icon";
import { useRef, type RefObject } from "react";
import { BuilderBody, BuilderHint, BuilderList, BuilderListItem, BuilderListRow, BuilderPalette, BuilderPaletteItem, BuilderProps, BuilderPropsHead, BuilderSection, BuilderSidebar, BuilderSwitchRow, BuilderTabs } from "@/components/ui/builder";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { fillSurveyText, groupLabels, groups, questionKinds, surveyVariables } from "../labels";
import { changeKind, hasScore, isChoiceKind, SURVEY_LIMITS } from "../survey-draft";
import type { NpsGroup, Question, QuestionKind, Survey, SurveyThanks } from "../types";
import styles from "./survey-editor.module.css";
import type { SurveyPreviewScreen, SurveySelection } from "./survey-preview";

export type SurveySidebarTab = "questions" | "screens";

const panelTabs: { value: SurveySidebarTab; label: string; icon: Icon }[] = [
  { value: "questions", label: "Perguntas", icon: SquaresFourIcon },
  { value: "screens", label: "Telas", icon: StackIcon },
];

export const kindIcons: Record<QuestionKind, Icon> = {
  nps: GaugeIcon,
  stars: StarIcon,
  choice: RadioButtonIcon,
  multiple: CheckSquareIcon,
  yesNo: ThumbsUpIcon,
  text: TextAlignLeftIcon,
};

const kinds = Object.keys(questionKinds) as QuestionKind[];

const SAMPLE = { name: "Helena Prado", project: "Rebranding Atelier Prado" };

type TextField = HTMLInputElement | HTMLTextAreaElement;

/** Insere a variável onde está o cursor do campo e devolve o foco logo depois dela. */
function insertAt(field: TextField | null, current: string, token: string, onChange: (value: string) => void) {
  const start = field?.selectionStart ?? current.length;
  const end = field?.selectionEnd ?? current.length;
  const before = current.slice(0, start);
  const spaced = before && !/\s$/.test(before) ? ` ${token}` : token;
  onChange(before + spaced + current.slice(end));
  requestAnimationFrame(() => {
    field?.focus();
    const caret = start + spaced.length;
    field?.setSelectionRange(caret, caret);
  });
}

/** As variáveis que o texto aceita, para inserir com um clique, e como a frase fica com um cliente de exemplo. */
function Variables({ field, value, onChange }: { field: RefObject<TextField | null>; value: string; onChange: (value: string) => void }) {
  const used = surveyVariables.some((variable) => value.includes(variable.token));
  return (
    <div className={styles.variables}>
      <div className={styles.variableRow}>
        {surveyVariables.map((variable) => (
          <Button key={variable.token} size="sm" radius="md" variant="outline" title={`Vira, por exemplo, ${variable.example}`} onClick={() => insertAt(field.current, value, variable.token, onChange)}>
            {variable.label}
          </Button>
        ))}
      </div>
      {used && <BuilderHint>Fica assim: {fillSurveyText(value, SAMPLE)}</BuilderHint>}
    </div>
  );
}

function PaletteKind({ kind, onAdd }: { kind: QuestionKind; onAdd: (kind: QuestionKind) => void }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `palette:${kind}`, data: { type: "palette", kind, label: questionKinds[kind].label } });
  return <BuilderPaletteItem ref={setNodeRef} icon={kindIcons[kind]} label={questionKinds[kind].label} dragging={isDragging} onClick={() => onAdd(kind)} {...listeners} {...attributes} />;
}

type QuestionPatch = (patch: Partial<Question>, key?: string) => void;

function QuestionProperties({ survey, question, onChange, onDuplicate, onRemove, onClose }: { survey: Survey; question: Question; onChange: QuestionPatch; onDuplicate: () => void; onRemove: () => void; onClose: () => void }) {
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const key = (field: string) => `${question.id}:${field}`;
  const locked = question.kind === "nps";
  const number = survey.questions.indexOf(question) + 1;
  const full = survey.questions.length >= SURVEY_LIMITS.questions;
  const kindOptions = kinds.filter((kind) => kind !== "nps").map((kind) => ({ value: kind, label: questionKinds[kind].label, caption: questionKinds[kind].description, icon: kindIcons[kind] }));

  return (
    <>
      <BuilderPropsHead title={`Pergunta ${number}`} onDuplicate={locked || full ? undefined : onDuplicate} onRemove={locked ? undefined : onRemove} onClose={onClose} />
      <BuilderProps>
        <BuilderSection title="Pergunta">
          <Field label="Enunciado" required>
            <Textarea ref={titleRef} size="sm" rows={2} value={question.title} maxLength={180} onChange={(event) => onChange({ title: event.target.value }, key("title"))} />
          </Field>
          <Variables field={titleRef} value={question.title} onChange={(title) => onChange({ title })} />
          <Field label="Explicação">
            <Input size="sm" value={question.help} maxLength={140} placeholder="Aparece embaixo da pergunta" onChange={(event) => onChange({ help: event.target.value }, key("help"))} />
          </Field>
          {locked ? (
            <BuilderHint>A nota de 0 a 10 abre a pesquisa e não sai do lugar. É ela que dá o NPS, e nota de 0 a 6 abre uma tratativa na hora.</BuilderHint>
          ) : (
            <Field label="Tipo de resposta">
              <Select label="Tipo de resposta" size="sm" options={kindOptions} value={question.kind} onChange={(kind) => onChange(changeKind(question, kind))} />
            </Field>
          )}
          {question.kind === "stars" && (
            <Field label="Aspecto medido" required>
              <Input size="sm" value={question.aspect} maxLength={40} placeholder="Comunicação, Prazo" onChange={(event) => onChange({ aspect: event.target.value }, key("aspect"))} />
            </Field>
          )}
        </BuilderSection>

        {isChoiceKind(question.kind) && (
          <BuilderSection title="Alternativas">
            <div className={styles.options}>
              {question.options.map((option, index) => (
                <BuilderListRow key={index}>
                  <Input size="sm" value={option} maxLength={80} aria-label={`Alternativa ${index + 1}`} onChange={(event) => onChange({ options: question.options.map((entry, position) => (position === index ? event.target.value : entry)) }, key(`option-${index}`))} />
                  <IconButton label={`Tirar a alternativa ${index + 1}`} variant="ghost" size="sm" disabled={question.options.length <= 2} onClick={() => onChange({ options: question.options.filter((_, position) => position !== index) })}>
                    <TrashIcon />
                  </IconButton>
                </BuilderListRow>
              ))}
            </div>
            {question.options.length < SURVEY_LIMITS.options && (
              <Button size="sm" radius="md" variant="outline" iconStart={<PlusIcon />} onClick={() => onChange({ options: [...question.options, `Opção ${question.options.length + 1}`] })}>
                Adicionar alternativa
              </Button>
            )}
          </BuilderSection>
        )}

        {!locked && (
          <BuilderSection title="Regras">
            <BuilderSwitchRow title="Resposta obrigatória" checked={question.required} onChange={(required) => onChange({ required })} />
            <fieldset className={styles.checks}>
              <legend>Para quem aparece</legend>
              {groups.map((group) => (
                <Checkbox key={group} checked={question.showTo.includes(group)} onChange={(event) => onChange({ showTo: event.target.checked ? [...question.showTo, group] : question.showTo.filter((item) => item !== group) })}>
                  {groupLabels[group].plural}, notas {groupLabels[group].range}
                </Checkbox>
              ))}
            </fieldset>
            <BuilderHint>Sem faixa marcada, aparece para todos. Com faixa, só depois de uma nota dela.</BuilderHint>
          </BuilderSection>
        )}
      </BuilderProps>
    </>
  );
}

function IntroProperties({ survey, onSurvey, onClose }: { survey: Survey; onSurvey: (patch: Partial<Survey>, key?: string) => void; onClose: () => void }) {
  const introRef = useRef<HTMLTextAreaElement>(null);
  return (
    <>
      <BuilderPropsHead title="Saudação" onClose={onClose} />
      <BuilderProps>
        <BuilderSection title="Abertura">
          <Field label="O que o cliente lê ao abrir">
            <Textarea ref={introRef} size="sm" rows={3} value={survey.intro} maxLength={240} onChange={(event) => onSurvey({ intro: event.target.value }, "intro")} />
          </Field>
          <Variables field={introRef} value={survey.intro} onChange={(intro) => onSurvey({ intro })} />
          <BuilderHint>O nome da pesquisa, em cima da saudação, muda na etapa Ajustes.</BuilderHint>
        </BuilderSection>
      </BuilderProps>
    </>
  );
}

function ThanksProperties({ survey, group, onThanks, onClose }: { survey: Survey; group: NpsGroup; onThanks: (group: NpsGroup, patch: Partial<SurveyThanks>, key?: string) => void; onClose: () => void }) {
  const textRef = useRef<HTMLTextAreaElement>(null);
  const thanks = survey.thanks[group];
  const note = group === "promoter" ? (survey.testimonial ? "Embaixo vai o botão de deixar um depoimento." : "Ligue o convite de depoimento na etapa Ajustes para o promotor ver o botão.") : group === "detractor" ? "Embaixo vai o atalho de falar pelo WhatsApp." : "O neutro vê só a mensagem.";
  return (
    <>
      <BuilderPropsHead title="Agradecimento" onClose={onClose} />
      <BuilderProps>
        <BuilderSection title={`${groupLabels[group].plural}, notas ${groupLabels[group].range}`}>
          <Field label="Título" required>
            <Input size="sm" value={thanks.title} maxLength={80} onChange={(event) => onThanks(group, { title: event.target.value }, `thanks-title:${group}`)} />
          </Field>
          <Field label="Mensagem">
            <Textarea ref={textRef} size="sm" rows={4} value={thanks.text} maxLength={320} onChange={(event) => onThanks(group, { text: event.target.value }, `thanks-text:${group}`)} />
          </Field>
          <Variables field={textRef} value={thanks.text} onChange={(text) => onThanks(group, { text })} />
          <BuilderHint>{note}</BuilderHint>
        </BuilderSection>
      </BuilderProps>
    </>
  );
}

export type SurveySidebarProps = {
  tab: SurveySidebarTab;
  onTab: (tab: SurveySidebarTab) => void;
  survey: Survey;
  selection: SurveySelection;
  screen: SurveyPreviewScreen;
  onScreen: (screen: SurveyPreviewScreen) => void;
  onAdd: (kind: QuestionKind) => void;
  onSurvey: (patch: Partial<Survey>, key?: string) => void;
  onQuestion: (id: string, patch: Partial<Question>, key?: string) => void;
  onThanks: (group: NpsGroup, patch: Partial<SurveyThanks>, key?: string) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
};

const countLabel = (count: number) => (count === 0 ? "Sem perguntas" : count === 1 ? "1 pergunta" : `${count} perguntas`);

// O painel do construtor de pesquisa: as abas Perguntas (os tipos para arrastar ou clicar) e Telas (a pesquisa
// e o agradecimento de cada faixa). Com algo selecionado no palco, o painel vira as propriedades dele.
export function SurveySidebar(props: SurveySidebarProps) {
  const { survey, selection, screen } = props;
  const question = selection?.kind === "question" ? survey.questions.find((entry) => entry.id === selection.id) : undefined;

  if (question) {
    return (
      <BuilderSidebar label="Propriedades da pergunta">
        <QuestionProperties survey={survey} question={question} onChange={(patch, key) => props.onQuestion(question.id, patch, key)} onDuplicate={() => props.onDuplicate(question.id)} onRemove={() => props.onRemove(question.id)} onClose={props.onClose} />
      </BuilderSidebar>
    );
  }
  if (selection?.kind === "intro") {
    return (
      <BuilderSidebar label="Propriedades da saudação">
        <IntroProperties survey={survey} onSurvey={props.onSurvey} onClose={props.onClose} />
      </BuilderSidebar>
    );
  }
  if (selection?.kind === "thanks" && screen !== "form") {
    return (
      <BuilderSidebar label="Propriedades do agradecimento">
        <ThanksProperties survey={survey} group={screen} onThanks={props.onThanks} onClose={props.onClose} />
      </BuilderSidebar>
    );
  }

  const scored = hasScore(survey);

  return (
    <BuilderSidebar label="Painel do construtor">
      <BuilderTabs label="Partes do painel" tabs={panelTabs} value={props.tab} onChange={props.onTab} />
      <BuilderBody>
        {props.tab === "questions" ? (
          <>
            <BuilderPalette>
              {kinds
                .filter((kind) => kind !== "nps" || !scored)
                .map((kind) => (
                  <PaletteKind key={kind} kind={kind} onAdd={props.onAdd} />
                ))}
            </BuilderPalette>
            <BuilderHint>Clique num tipo para pôr no fim da pesquisa, ou arraste até o lugar. Clique numa pergunta da pesquisa para editar.</BuilderHint>
          </>
        ) : (
          <>
            <BuilderList>
              <BuilderListItem title="Pesquisa" caption={countLabel(survey.questions.length)} current={screen === "form"} onOpen={() => props.onScreen("form")} />
              {groups.map((group) => (
                <BuilderListItem key={group} title={`Agradecimento, ${groupLabels[group].plural.toLowerCase()}`} caption={`Notas ${groupLabels[group].range}. ${survey.thanks[group].title || "Sem título"}`} current={screen === group} onOpen={() => props.onScreen(group)} />
              ))}
            </BuilderList>
            <BuilderHint>Cada faixa de nota vê o agradecimento dela depois de enviar.</BuilderHint>
          </>
        )}
      </BuilderBody>
    </BuilderSidebar>
  );
}
