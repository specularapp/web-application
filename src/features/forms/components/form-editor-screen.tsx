"use client";

import { DndContext, DragOverlay, PointerSensor, pointerWithin, rectIntersection, useSensor, useSensors, type CollisionDetection, type DragEndEvent, type DragMoveEvent, type DragOverEvent, type DragStartEvent } from "@dnd-kit/core";
import { ArrowClockwiseIcon, ArrowCounterClockwiseIcon, ArrowLeftIcon, ArrowRightIcon, CaretLeftIcon, CaretRightIcon, CheckIcon, DesktopIcon, DeviceMobileIcon, FloppyDiskIcon, XIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { useFloatingActionsRegistration } from "@/components/layout/floating-actions";
import { Topbar } from "@/components/layout/topbar";
import { useToast } from "@/components/providers/toast-provider";
import { BuilderDock, BuilderDockGroup, BuilderDockNote, BuilderDragChip, BuilderStage, BuilderWorkspace } from "@/components/ui/builder";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { BrowserFrame, PhoneAddress, PhoneFrame } from "@/components/ui/device-frame";
import { IconButton } from "@/components/ui/icon-button";
import { StepBar } from "@/components/ui/step-bar";
import { Tooltip } from "@/components/ui/tooltip";
import type { AiUsage } from "@/features/ai/summary";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { useHistory } from "@/hooks/use-history";
import { callAction } from "@/lib/action";
import { saveIntakeFormAction } from "../actions";
import { addPage, blockingFormChecks, checkForm, duplicateQuestion, FORM_LIMITS, initialDraft, insertQuestion, movePage, moveQuestion, newQuestion, pageQuestions, removePage, removeQuestion, toFormInput, updateQuestion, type FormDraft } from "../draft";
import { intakeFormAddress, intakeFormUrl } from "../share";
import type { IntakeForm, IntakeFormClient, IntakeFormProject, IntakeFormStatus, IntakeQuestion, IntakeQuestionType } from "../summary";
import { FormCanvas, type FormOrganization, type FormSelection, type FormView } from "./form-builder-canvas";
import { FormSidebar, type FormSidebarTab } from "./form-builder-sidebar";
import styles from "./form-builder.module.css";
import { FormPublish } from "./form-publish";

export type FormEditorScreenProps = { form: IntakeForm | null; projects: IntakeFormProject[]; clients: IntakeFormClient[]; organization: FormOrganization; ai: AiUsage };

type EditorStep = "content" | "publish";

const steps: { id: EditorStep; label: string; hint: string }[] = [
  { id: "content", label: "Conteúdo", hint: "Monte as páginas e as perguntas" },
  { id: "publish", label: "Publicação", hint: "Projeto, cliente, validade e conferência" },
];

/* Só as perguntas e a página recebem o que é arrastado; entre os dois debaixo do ponteiro, ganha a pergunta. */
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  const found = hits.length > 0 ? hits : rectIntersection(args);
  return found.toSorted((a, b) => Number(String(b.id).startsWith("drop-question")) - Number(String(a.id).startsWith("drop-question")));
};

/** Onde soltar, pela altura do ponteiro sobre a pergunta: na metade de cima entra antes, na de baixo depois. */
function targetOf(event: DragOverEvent | DragMoveEvent | DragEndEvent): number | null {
  const { over } = event;
  if (!over) return null;
  const index = (over.data.current as { index?: number } | undefined)?.index;
  if (index === undefined) return null;
  if (String(over.id) === "drop-page") return index;
  const start = (event.activatorEvent as PointerEvent | undefined)?.clientY ?? 0;
  const below = start + event.delta.y > over.rect.top + over.rect.height / 2;
  return index + (below ? 1 : 0);
}

// O construtor do formulário em duas etapas, na faixa de etapas da casa: em Conteúdo, o painel à esquerda (os
// campos, as páginas e as propriedades do que estiver selecionado) e o formulário no meio, dentro do aparelho,
// do jeito que o cliente vê; em Publicação, o projeto, o cliente, a validade e a conferência. Arrastar ou clicar
// adiciona, a alça reordena e tudo desfaz com Ctrl+Z. As ações moram no topo padrão.
export function FormEditorScreen({ form, projects, clients, organization, ai }: FormEditorScreenProps) {
  const router = useRouter();
  const { toast } = useToast();
  const dndId = useId();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const { value: draft, change, undo, redo, canUndo, canRedo, version } = useHistory<FormDraft>(initialDraft(form, projects));
  const [step, setStep] = useState<EditorStep>("content");
  const [selection, setSelection] = useState<FormSelection>(null);
  const [tab, setTab] = useState<FormSidebarTab>("fields");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [view, setView] = useState<FormView>(0);
  const [target, setTarget] = useState<number | null>(null);
  const [dragLabel, setDragLabel] = useState<string | null>(null);
  const [saving, setSaving] = useState<IntakeFormStatus | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const project = projects.find((entry) => entry.id === draft.projectId) ?? null;
  const checks = useMemo(() => checkForm(draft), [draft]);
  const blocked = blockingFormChecks(checks).length > 0;
  const dirty = version > 0;
  const page = view === "success" ? draft.pageCount - 1 : Math.min(view, draft.pageCount - 1);
  const full = draft.questions.length >= FORM_LIMITS.questions;
  const exit = (form ? `/formularios/${form.id}` : "/formularios") as Route;

  const show = (next: FormView) => {
    setView(next);
    setSelection(null);
  };

  const patchDraft = (patch: Partial<FormDraft>, key?: string) => change((current) => ({ ...current, ...patch }), key);

  /* ---------------------------------------------- perguntas ---------------------------------------------- */

  const place = (question: IntakeQuestion, index?: number) => {
    change((current) => insertQuestion(current, question, index));
    setView(question.page);
    setSelection({ kind: "question", id: question.id });
  };

  /** Clicar num campo do painel: entra logo depois da pergunta selecionada, ou no fim da página à vista. */
  const addQuestion = (type: IntakeQuestionType) => {
    if (full) return toast({ title: "Limite de perguntas", description: `Um formulário leva até ${FORM_LIMITS.questions} perguntas.`, tone: "warning" });
    const selected = selection?.kind === "question" ? draft.questions.find((entry) => entry.id === selection.id) : undefined;
    const question = newQuestion(type, selected?.page ?? page);
    place(question, selected ? pageQuestions(draft, selected.page).indexOf(selected) + 1 : undefined);
  };

  const duplicate = (id: string) => {
    let created: string | null = null;
    change((current) => {
      const result = duplicateQuestion(current, id);
      created = result.id;
      return result.draft;
    });
    if (created) setSelection({ kind: "question", id: created });
  };

  const remove = (id: string) => {
    change((current) => removeQuestion(current, id));
    setSelection(null);
  };

  /* ---------------------------------------------- arrastar ---------------------------------------------- */

  const onDragStart = (event: DragStartEvent) => setDragLabel((event.active.data.current?.label as string) ?? null);

  const follow = (event: DragOverEvent | DragMoveEvent) => {
    const next = targetOf(event);
    if (next === null) {
      if (!event.over) setTarget(null);
      return;
    }
    setTarget((current) => (current === next ? current : next));
  };

  const onDragEnd = (event: DragEndEvent) => {
    const where = targetOf(event);
    setTarget(null);
    setDragLabel(null);
    if (where === null) return;
    const data = event.active.data.current as { type: string; id?: string; question?: IntakeQuestionType };
    if (data.type === "palette" && data.question) {
      if (full) return;
      place(newQuestion(data.question, page), where);
    } else if (data.type === "question" && data.id) {
      const id = data.id;
      change((current) => moveQuestion(current, id, page, where));
    }
  };

  /* ---------------------------------------------- teclado ---------------------------------------------- */

  useEffect(() => {
    if (step !== "content") return;
    const onKey = (event: KeyboardEvent) => {
      const element = event.target instanceof Element ? event.target : null;
      const typing = Boolean(element?.closest("input, textarea, select, [contenteditable='true']"));
      const inDialog = Boolean(element?.closest("[role='dialog'], [role='listbox']"));
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (mod && key === "z" && !typing) {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (mod && key === "y" && !typing) {
        event.preventDefault();
        redo();
      } else if (event.key === "Escape" && !typing && !inDialog) {
        setSelection(null);
      } else if ((event.key === "Delete" || event.key === "Backspace") && !typing && !inDialog && selection?.kind === "question") {
        event.preventDefault();
        const id = selection.id;
        change((current) => removeQuestion(current, id));
        setSelection(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, undo, redo, change, selection]);

  /* ---------------------------------------------- salvar ---------------------------------------------- */

  const save = async (status: IntakeFormStatus) => {
    if (saving) return;
    if (status === "published") {
      setAttempted(true);
      if (blocked) {
        setStep("publish");
        return;
      }
    }
    setSaving(status);
    const result = await callAction(saveIntakeFormAction(toFormInput(draft, status, form?.id)));
    setSaving(null);
    if (!result.ok) {
      toast({ title: "Não deu para salvar", description: result.error, tone: "danger" });
      return;
    }
    if (status === "published") await navigator.clipboard.writeText(intakeFormUrl(result.token)).catch(() => undefined);
    toast({ title: status === "published" ? "Formulário publicado" : "Formulário salvo", description: status === "published" ? "O link foi copiado e já pode ser enviado ao cliente." : "Você pode continuar a edição depois.", tone: "success" });
    router.push(`/formularios/${result.id}` as Route);
  };

  /* Salvar sem publicar mantém a situação de quem já está no ar ou encerrado; formulário novo fica em rascunho. */
  const keepStatus: IntakeFormStatus = form?.status ?? "draft";
  const saveLabel = keepStatus === "draft" ? "Salvar rascunho" : "Salvar";
  const publishLabel = form?.status === "published" ? "Salvar e publicar" : "Publicar";
  const leave = () => (dirty ? setLeaving(true) : router.push(exit));

  useFloatingActionsRegistration(
    mobile && !leaving
      ? step === "content"
        ? {
            primary: { label: "Continuar", icon: <ArrowRightIcon weight="bold" />, onClick: () => setStep("publish") },
            extras: [{ label: saveLabel, icon: <FloppyDiskIcon weight="bold" />, onClick: () => void save(keepStatus) }],
            cancel: { label: "Sair do construtor", onClick: leave },
          }
        : {
            primary: { label: saving === "published" ? "Publicando" : publishLabel, icon: <CheckIcon weight="bold" />, loading: saving === "published", onClick: () => void save("published") },
            extras: [
              { label: saveLabel, icon: <FloppyDiskIcon weight="bold" />, onClick: () => void save(keepStatus) },
              { label: "Voltar para o conteúdo", icon: <ArrowLeftIcon weight="bold" />, onClick: () => setStep("content") },
            ],
            cancel: { label: "Sair do construtor", onClick: leave },
          }
      : null,
  );

  const address = intakeFormAddress();
  const canvas = (
    <FormCanvas
      draft={draft}
      project={project}
      organization={organization}
      view={view}
      onView={show}
      editing={{ selection, target, dragging: dragLabel !== null, onSelect: setSelection, onDuplicate: duplicate, onRemove: remove }}
    />
  );

  return (
    <div className={styles.screen}>
      <Topbar title={form ? "Editar formulário" : "Novo formulário"} ai={ai} />
      {!mobile && (
        <HeaderSlot position="action">
          {step === "content" ? (
            <>
              <HeaderAction variant="secondary" label="Sair" icon={XIcon} disabled={saving !== null} onClick={leave} />
              <HeaderAction variant="secondary" label={saveLabel} icon={FloppyDiskIcon} loading={saving !== null && saving !== "published"} onClick={() => void save(keepStatus)} />
              <HeaderAction label="Continuar" icon={ArrowRightIcon} onClick={() => setStep("publish")} />
            </>
          ) : (
            <>
              <HeaderAction variant="secondary" label="Voltar" icon={ArrowLeftIcon} disabled={saving !== null} onClick={() => setStep("content")} />
              <HeaderAction variant="secondary" label={saveLabel} icon={FloppyDiskIcon} loading={saving !== null && saving !== "published"} onClick={() => void save(keepStatus)} />
              <HeaderAction label={publishLabel} icon={CheckIcon} loading={saving === "published"} onClick={() => void save("published")} />
            </>
          )}
        </HeaderSlot>
      )}

      <StepBar label="Etapas do formulário" steps={steps} current={step} onChange={setStep} />

      {step === "publish" ? (
        <FormPublish draft={draft} projects={projects} clients={clients} checks={checks} attempted={attempted} onDraft={patchDraft} />
      ) : (
        <DndContext id={dndId} sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragOver={follow} onDragMove={follow} onDragEnd={onDragEnd} onDragCancel={() => (setTarget(null), setDragLabel(null))}>
          <BuilderWorkspace>
            <FormSidebar
              tab={tab}
              onTab={setTab}
              draft={draft}
              selection={selection}
              view={view}
              onView={show}
              onAdd={addQuestion}
              onDraft={patchDraft}
              onQuestion={(id, patch, key) => {
                change((current) => updateQuestion(current, id, patch), key);
                if (patch.page !== undefined) setView(patch.page);
              }}
              onDuplicate={duplicate}
              onRemove={remove}
              onAddPage={() => {
                change(addPage);
                show(draft.pageCount);
              }}
              onMovePage={(index, direction) => {
                change((current) => movePage(current, index, direction));
                show(index + direction);
              }}
              onRemovePage={(index) => {
                change((current) => removePage(current, index));
                show(Math.max(0, index - 1));
              }}
              onClose={() => setSelection(null)}
            />
            <BuilderStage
              label="O formulário"
              device={mobile ? "bare" : device}
              dock={
                <BuilderDock label="Visualização do formulário">
                  {!mobile && (
                    <BuilderDockGroup>
                      <Tooltip content="Computador">
                        <IconButton label="Ver no computador" variant={device === "desktop" ? "secondary" : "ghost"} size="sm" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}>
                          <DesktopIcon />
                        </IconButton>
                      </Tooltip>
                      <Tooltip content="Celular">
                        <IconButton label="Ver no celular" variant={device === "mobile" ? "secondary" : "ghost"} size="sm" aria-pressed={device === "mobile"} onClick={() => setDevice("mobile")}>
                          <DeviceMobileIcon />
                        </IconButton>
                      </Tooltip>
                    </BuilderDockGroup>
                  )}
                  <BuilderDockGroup>
                    <IconButton label="Página anterior" variant="ghost" size="sm" disabled={view !== "success" && page === 0} onClick={() => show(view === "success" ? draft.pageCount - 1 : page - 1)}>
                      <CaretLeftIcon />
                    </IconButton>
                    <BuilderDockNote>{view === "success" ? "Depois do envio" : `Página ${page + 1} de ${draft.pageCount}`}</BuilderDockNote>
                    <IconButton label="Próxima página" variant="ghost" size="sm" disabled={view === "success"} onClick={() => show(page === draft.pageCount - 1 ? "success" : page + 1)}>
                      <CaretRightIcon />
                    </IconButton>
                  </BuilderDockGroup>
                  <BuilderDockGroup>
                    <Tooltip content="Desfazer (Ctrl+Z)">
                      <IconButton label="Desfazer" variant="ghost" size="sm" disabled={!canUndo} onClick={undo}>
                        <ArrowCounterClockwiseIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip content="Refazer (Ctrl+Shift+Z)">
                      <IconButton label="Refazer" variant="ghost" size="sm" disabled={!canRedo} onClick={redo}>
                        <ArrowClockwiseIcon />
                      </IconButton>
                    </Tooltip>
                  </BuilderDockGroup>
                </BuilderDock>
              }
            >
              {mobile ? canvas : device === "desktop" ? <BrowserFrame address={address}>{canvas}</BrowserFrame> : <PhoneFrame bar={<PhoneAddress address={address} />}>{canvas}</PhoneFrame>}
            </BuilderStage>
          </BuilderWorkspace>
          <DragOverlay dropAnimation={null}>{dragLabel && <BuilderDragChip>{dragLabel}</BuilderDragChip>}</DragOverlay>
        </DndContext>
      )}

      <ConfirmDialog
        open={leaving}
        title="Sair sem salvar?"
        description="As mudanças deste formulário ainda não foram salvas e se perdem ao sair."
        confirmLabel="Sair sem salvar"
        cancelLabel="Continuar editando"
        onClose={() => setLeaving(false)}
        onConfirm={() => router.push(exit)}
      />
    </div>
  );
}
