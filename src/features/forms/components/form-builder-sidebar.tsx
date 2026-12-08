"use client";

import { useDraggable } from "@dnd-kit/core";
import { ArrowDownIcon, ArrowUpIcon, CalendarDotsIcon, EnvelopeSimpleIcon, ListChecksIcon, ParagraphIcon, PhoneIcon, PlusIcon, RadioButtonIcon, SquaresFourIcon, StackIcon, TextTIcon, TrashIcon, type Icon } from "@/components/ui/icon";
import { BuilderBody, BuilderHint, BuilderListRow, BuilderPalette, BuilderPaletteItem, BuilderProps, BuilderPropsHead, BuilderSection, BuilderSidebar, BuilderSwitchRow, BuilderTabs } from "@/components/ui/builder";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FORM_LIMITS, pageQuestions, questionNumber, type FormDraft } from "../draft";
import { profileFieldOptions, questionTypeLabels } from "../labels";
import type { IntakeProfileField, IntakeQuestion, IntakeQuestionType } from "../summary";
import type { FormSelection, FormView } from "./form-builder-canvas";
import styles from "./form-builder.module.css";

export type FormSidebarTab = "fields" | "pages";

const panelTabs: { value: FormSidebarTab; label: string; icon: Icon }[] = [
  { value: "fields", label: "Campos", icon: SquaresFourIcon },
  { value: "pages", label: "Páginas", icon: StackIcon },
];

export const questionTypeIcons: Record<IntakeQuestionType, Icon> = {
  short_text: TextTIcon,
  long_text: ParagraphIcon,
  email: EnvelopeSimpleIcon,
  phone: PhoneIcon,
  single_choice: RadioButtonIcon,
  multiple_choice: ListChecksIcon,
  date: CalendarDotsIcon,
};

const questionTypes = Object.keys(questionTypeLabels) as IntakeQuestionType[];

const typeOptions = questionTypes.map((type) => ({ value: type, label: questionTypeLabels[type], icon: questionTypeIcons[type] }));

const isChoice = (type: IntakeQuestionType) => type === "single_choice" || type === "multiple_choice";

/** O tipo que cada campo do cadastro exige, para a pergunta acompanhar quando é ligada a ele. */
const typeForProfile = (field: IntakeProfileField | null, current: IntakeQuestionType): IntakeQuestionType => {
  if (field === "email") return "email";
  if (field === "phone") return "phone";
  if (field === "about") return current === "long_text" ? "long_text" : "short_text";
  return field ? "short_text" : current;
};

function PaletteField({ type, onAdd }: { type: IntakeQuestionType; onAdd: (type: IntakeQuestionType) => void }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `palette:${type}`, data: { type: "palette", question: type, label: questionTypeLabels[type] } });
  return <BuilderPaletteItem ref={setNodeRef} icon={questionTypeIcons[type]} label={questionTypeLabels[type]} dragging={isDragging} onClick={() => onAdd(type)} {...listeners} {...attributes} />;
}

type Patch = (patch: Partial<FormDraft>, key?: string) => void;

function QuestionProperties({ draft, question, onChange, onDuplicate, onRemove, onClose }: { draft: FormDraft; question: IntakeQuestion; onChange: (patch: Partial<IntakeQuestion>, key?: string) => void; onDuplicate: () => void; onRemove: () => void; onClose: () => void }) {
  const key = (field: string) => `${question.id}:${field}`;
  const used = new Set(draft.questions.filter((entry) => entry.id !== question.id).map((entry) => entry.profileField));
  const mappings = profileFieldOptions.filter((option) => option.value === "none" || option.value === question.profileField || !used.has(option.value as IntakeProfileField));
  const pageOptions = Array.from({ length: draft.pageCount }, (_, page) => ({ value: String(page), label: `Página ${page + 1}` }));
  const choice = isChoice(question.type);

  const setType = (type: IntakeQuestionType) => {
    const keepsProfile = typeForProfile(question.profileField, type) === type;
    onChange({ type, options: isChoice(type) ? (question.options.length >= 2 ? question.options : ["Primeira opção", "Segunda opção"]) : [], profileField: keepsProfile ? question.profileField : null });
  };

  const setProfile = (value: string) => {
    const profileField = value === "none" ? null : (value as IntakeProfileField);
    const type = typeForProfile(profileField, question.type);
    onChange({ profileField, type, options: isChoice(type) ? question.options : [] });
  };

  return (
    <>
      <BuilderPropsHead title={`Pergunta ${questionNumber(draft, question.id)}`} onDuplicate={draft.questions.length < FORM_LIMITS.questions ? onDuplicate : undefined} onRemove={onRemove} onClose={onClose} />
      <BuilderProps>
        <BuilderSection title="Pergunta">
          <Field label="Texto da pergunta" required>
            <Textarea size="sm" rows={2} value={question.label} maxLength={160} onChange={(event) => onChange({ label: event.target.value }, key("label"))} />
          </Field>
          <Field label="Explicação">
            <Textarea size="sm" rows={2} value={question.description} maxLength={500} placeholder="Uma linha de apoio, se precisar" onChange={(event) => onChange({ description: event.target.value }, key("description"))} />
          </Field>
          <Field label="Tipo de resposta">
            <Select label="Tipo de resposta" size="sm" options={typeOptions} value={question.type} onChange={setType} />
          </Field>
          {question.type !== "multiple_choice" && (
            <Field label="Texto de exemplo">
              <Input size="sm" value={question.placeholder} maxLength={120} placeholder="Aparece dentro do campo vazio" onChange={(event) => onChange({ placeholder: event.target.value }, key("placeholder"))} />
            </Field>
          )}
        </BuilderSection>

        {choice && (
          <BuilderSection title="Opções">
            <div className={styles.options}>
              {question.options.map((option, index) => (
                <BuilderListRow key={index}>
                  <Input size="sm" value={option} maxLength={100} aria-label={`Opção ${index + 1}`} onChange={(event) => onChange({ options: question.options.map((entry, position) => (position === index ? event.target.value : entry)) }, key(`option-${index}`))} />
                  <IconButton label={`Tirar a opção ${index + 1}`} variant="ghost" size="sm" disabled={question.options.length <= 2} onClick={() => onChange({ options: question.options.filter((_, position) => position !== index) })}>
                    <TrashIcon />
                  </IconButton>
                </BuilderListRow>
              ))}
            </div>
            {question.options.length < FORM_LIMITS.options && (
              <Button size="sm" radius="md" variant="outline" iconStart={<PlusIcon />} onClick={() => onChange({ options: [...question.options, `Opção ${question.options.length + 1}`] })}>
                Adicionar opção
              </Button>
            )}
          </BuilderSection>
        )}

        <BuilderSection title="Regras">
          <BuilderSwitchRow title="Resposta obrigatória" description="Sem ela a pessoa não avança de página." checked={question.required} onChange={(required) => onChange({ required })} />
          <Field label="Atualiza o cadastro">
            <Select label="Atualiza o cadastro" size="sm" options={mappings} value={question.profileField ?? "none"} onChange={(value) => setProfile(String(value))} />
          </Field>
          <Field label="Página">
            <Select label="Página" size="sm" options={pageOptions} value={String(question.page)} onChange={(value) => onChange({ page: Number(value) })} />
          </Field>
        </BuilderSection>
      </BuilderProps>
    </>
  );
}

function CoverProperties({ draft, onDraft, onClose }: { draft: FormDraft; onDraft: Patch; onClose: () => void }) {
  return (
    <>
      <BuilderPropsHead title="Capa" onClose={onClose} />
      <BuilderProps>
        <BuilderSection title="Abertura">
          <Field label="Título" required>
            <Input size="sm" value={draft.title} maxLength={120} onChange={(event) => onDraft({ title: event.target.value }, "title")} />
          </Field>
          <Field label="Introdução">
            <Textarea size="sm" rows={4} value={draft.description} maxLength={1200} placeholder="O que a pessoa precisa saber antes de responder" onChange={(event) => onDraft({ description: event.target.value }, "description")} />
          </Field>
          <BuilderHint>O título aparece no topo de todas as páginas, e a introdução só na primeira.</BuilderHint>
        </BuilderSection>
      </BuilderProps>
    </>
  );
}

function EndingProperties({ draft, onDraft, onClose }: { draft: FormDraft; onDraft: Patch; onClose: () => void }) {
  return (
    <>
      <BuilderPropsHead title="Envio" onClose={onClose} />
      <BuilderProps>
        <BuilderSection title="Botão">
          <Field label="Texto do botão" required>
            <Input size="sm" value={draft.submitLabel} maxLength={40} onChange={(event) => onDraft({ submitLabel: event.target.value }, "submit")} />
          </Field>
        </BuilderSection>
        <BuilderSection title="Consentimento">
          <Field label="Texto que a pessoa aceita" required>
            <Textarea size="sm" rows={5} value={draft.consentText} maxLength={1000} onChange={(event) => onDraft({ consentText: event.target.value }, "consent")} />
          </Field>
          <BuilderHint>O texto aceito e a data ficam guardados junto de cada resposta.</BuilderHint>
        </BuilderSection>
      </BuilderProps>
    </>
  );
}

function SuccessProperties({ draft, onDraft, onClose }: { draft: FormDraft; onDraft: Patch; onClose: () => void }) {
  return (
    <>
      <BuilderPropsHead title="Confirmação" onClose={onClose} />
      <BuilderProps>
        <BuilderSection title="Depois do envio">
          <Field label="Título" required>
            <Input size="sm" value={draft.successTitle} maxLength={80} onChange={(event) => onDraft({ successTitle: event.target.value }, "success-title")} />
          </Field>
          <Field label="Mensagem" required>
            <Textarea size="sm" rows={4} value={draft.successMessage} maxLength={500} onChange={(event) => onDraft({ successMessage: event.target.value }, "success-message")} />
          </Field>
        </BuilderSection>
      </BuilderProps>
    </>
  );
}

export type FormSidebarProps = {
  tab: FormSidebarTab;
  onTab: (tab: FormSidebarTab) => void;
  draft: FormDraft;
  selection: FormSelection;
  view: FormView;
  onView: (view: FormView) => void;
  onAdd: (type: IntakeQuestionType) => void;
  onDraft: Patch;
  onQuestion: (id: string, patch: Partial<IntakeQuestion>, key?: string) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
  onAddPage: () => void;
  onMovePage: (page: number, direction: -1 | 1) => void;
  onRemovePage: (page: number) => void;
  onClose: () => void;
};

const countLabel = (count: number) => (count === 0 ? "Sem perguntas" : count === 1 ? "1 pergunta" : `${count} perguntas`);

// O painel do construtor de formulário: as abas Campos (os tipos de pergunta para arrastar ou clicar) e Páginas
// (a ordem das páginas e a tela de depois do envio). Com algo selecionado no palco, o painel vira as
// propriedades dele.
export function FormSidebar(props: FormSidebarProps) {
  const { draft, selection, view } = props;
  const question = selection?.kind === "question" ? draft.questions.find((entry) => entry.id === selection.id) : undefined;

  if (question) {
    return (
      <BuilderSidebar label="Propriedades da pergunta">
        <QuestionProperties draft={draft} question={question} onChange={(patch, key) => props.onQuestion(question.id, patch, key)} onDuplicate={() => props.onDuplicate(question.id)} onRemove={() => props.onRemove(question.id)} onClose={props.onClose} />
      </BuilderSidebar>
    );
  }
  if (selection?.kind === "cover") {
    return (
      <BuilderSidebar label="Propriedades da capa">
        <CoverProperties draft={draft} onDraft={props.onDraft} onClose={props.onClose} />
      </BuilderSidebar>
    );
  }
  if (selection?.kind === "ending") {
    return (
      <BuilderSidebar label="Propriedades do envio">
        <EndingProperties draft={draft} onDraft={props.onDraft} onClose={props.onClose} />
      </BuilderSidebar>
    );
  }
  if (selection?.kind === "success") {
    return (
      <BuilderSidebar label="Propriedades da confirmação">
        <SuccessProperties draft={draft} onDraft={props.onDraft} onClose={props.onClose} />
      </BuilderSidebar>
    );
  }

  return (
    <BuilderSidebar label="Painel do construtor">
      <BuilderTabs label="Partes do painel" tabs={panelTabs} value={props.tab} onChange={props.onTab} />
      <BuilderBody>
        {props.tab === "fields" ? (
          <>
            <BuilderPalette>
              {questionTypes.map((type) => (
                <PaletteField key={type} type={type} onAdd={props.onAdd} />
              ))}
            </BuilderPalette>
            <BuilderHint>Clique num campo para pôr no fim da página à vista, ou arraste até o lugar. Clique numa pergunta do formulário para editar.</BuilderHint>
          </>
        ) : (
          <>
            <ol className={styles.pages}>
              {Array.from({ length: draft.pageCount }, (_, page) => {
                const questions = pageQuestions(draft, page);
                return (
                  <li key={page} className={styles.page} data-current={view === page || undefined}>
                    <button type="button" className={styles.pageOpen} aria-current={view === page ? "page" : undefined} onClick={() => props.onView(page)}>
                      <strong>Página {page + 1}</strong>
                      <small>{questions.length > 0 ? questions.map((entry) => entry.label || "Pergunta sem texto").join(", ") : countLabel(0)}</small>
                    </button>
                    <IconButton label={`Subir a página ${page + 1}`} variant="ghost" size="sm" disabled={page === 0} onClick={() => props.onMovePage(page, -1)}>
                      <ArrowUpIcon />
                    </IconButton>
                    <IconButton label={`Descer a página ${page + 1}`} variant="ghost" size="sm" disabled={page === draft.pageCount - 1} onClick={() => props.onMovePage(page, 1)}>
                      <ArrowDownIcon />
                    </IconButton>
                    <IconButton label={`Tirar a página ${page + 1}`} variant="ghost" size="sm" disabled={draft.pageCount <= 1} onClick={() => props.onRemovePage(page)}>
                      <TrashIcon />
                    </IconButton>
                  </li>
                );
              })}
              <li className={styles.page} data-current={view === "success" || undefined}>
                <button type="button" className={styles.pageOpen} aria-current={view === "success" ? "page" : undefined} onClick={() => props.onView("success")}>
                  <strong>Depois do envio</strong>
                  <small>{draft.successTitle || "Confirmação"}</small>
                </button>
              </li>
            </ol>
            {draft.pageCount < FORM_LIMITS.pages && (
              <Button size="sm" radius="md" variant="outline" iconStart={<PlusIcon />} onClick={props.onAddPage}>
                Nova página
              </Button>
            )}
            <BuilderHint>Tirar uma página leva as perguntas dela para a anterior. Página vazia não é publicada.</BuilderHint>
          </>
        )}
      </BuilderBody>
    </BuilderSidebar>
  );
}
