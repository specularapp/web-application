"use client";

import { DndContext, DragOverlay, PointerSensor, pointerWithin, rectIntersection, useSensor, useSensors, type CollisionDetection, type DragEndEvent, type DragMoveEvent, type DragOverEvent, type DragStartEvent } from "@dnd-kit/core";
import { ArrowClockwiseIcon, ArrowCounterClockwiseIcon, ArrowLeftIcon, ArrowRightIcon, CaretLeftIcon, CaretRightIcon, CheckIcon, DesktopIcon, DeviceMobileIcon, HandTapIcon, PauseIcon, PlayIcon, XIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { useFloatingActionsRegistration } from "@/components/layout/floating-actions";
import type { TeamBrandOrganization } from "@/components/layout/team-brand";
import { useToast } from "@/components/providers/toast-provider";
import { BuilderDock, BuilderDockGroup, BuilderDockNote, BuilderDragChip, BuilderStage, BuilderWorkspace } from "@/components/ui/builder";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { BrowserFrame, PhoneAddress, PhoneFrame } from "@/components/ui/device-frame";
import { IconButton } from "@/components/ui/icon-button";
import { StepBar } from "@/components/ui/step-bar";
import { Tooltip } from "@/components/ui/tooltip";
import { useHistory } from "@/hooks/use-history";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { siteConfig } from "@/lib/metadata";
import { groupLabels, groups } from "../labels";
import { blankQuestion, blockingSurveyChecks, checkSurvey, duplicateQuestion, hasScore, insertQuestion, moveQuestion, removeQuestion, SURVEY_LIMITS, updateQuestion } from "../survey-draft";
import type { NpsGroup, Question, QuestionKind, Survey, SurveyStatus, SurveyThanks } from "../types";
import { callAction } from "@/lib/action";
import { saveSurveyAction } from "../actions";
import { NPS_BASE } from "./parts";
import styles from "./survey-editor.module.css";
import { SurveyPage, type SurveyPreviewScreen, type SurveySelection } from "./survey-preview";
import { SurveySettings } from "./survey-settings";
import { SurveySidebar, type SurveySidebarTab } from "./survey-sidebar";

type EditorStep = "content" | "settings";

const steps: { id: EditorStep; label: string; hint: string }[] = [
  { id: "content", label: "Conteúdo", hint: "Saudação, perguntas e agradecimentos" },
  { id: "settings", label: "Ajustes", hint: "Nome, cor, projetos, caminhos e conferência" },
];

const screens: SurveyPreviewScreen[] = ["form", ...groups];

const screenLabel = (screen: SurveyPreviewScreen) => (screen === "form" ? "Pesquisa" : `Agradecimento, ${groupLabels[screen].plural.toLowerCase()}`);

const address = `${siteConfig.url.replace(/^https?:\/\//, "")}/avaliacao`;

/* Só as perguntas e o fim da lista recebem o que é arrastado; entre os dois debaixo do ponteiro, ganha a pergunta. */
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  const found = hits.length > 0 ? hits : rectIntersection(args);
  return found.toSorted((a, b) => Number(String(b.id).startsWith("drop-question")) - Number(String(a.id).startsWith("drop-question")));
};

/** Onde soltar, pela altura do ponteiro sobre a pergunta: na metade de cima entra antes, na de baixo depois. */
function targetOf(event: DragOverEvent | DragMoveEvent | DragEndEvent, floor: number): number | null {
  const { over } = event;
  if (!over) return null;
  const index = (over.data.current as { index?: number } | undefined)?.index;
  if (index === undefined) return null;
  if (String(over.id) === "drop-end") return Math.max(floor, index);
  const start = (event.activatorEvent as PointerEvent | undefined)?.clientY ?? 0;
  const below = start + event.delta.y > over.rect.top + over.rect.height / 2;
  return Math.max(floor, index + (below ? 1 : 0));
}

// O construtor da pesquisa em duas etapas, na faixa de etapas da casa: em Conteúdo, o painel à esquerda (os
// tipos de pergunta, as telas e as propriedades do que estiver selecionado) e a pesquisa no meio, dentro do
// aparelho, do jeito que o cliente vê; em Ajustes, o nome, a cor, os projetos, os caminhos e a conferência.
// Arrastar ou clicar adiciona, a alça reordena, tudo desfaz com Ctrl+Z e o modo de responder deixa sentir o
// caminho do cliente. As ações moram no topo padrão. Salvar grava no banco; a primeira gravação dá o endereço da pesquisa.
export function SurveyEditor({ survey: initial, organization, link: initialLink = null }: { survey: Survey; organization: TeamBrandOrganization; link?: string | null }) {
  const router = useRouter();
  const { toast } = useToast();
  const dndId = useId();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const { value: survey, change, undo, redo, canUndo, canRedo, version } = useHistory(initial);
  const [step, setStep] = useState<EditorStep>("content");
  const [selection, setSelection] = useState<SurveySelection>(null);
  const [tab, setTab] = useState<SurveySidebarTab>("questions");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [screen, setScreen] = useState<SurveyPreviewScreen>("form");
  const [answering, setAnswering] = useState(false);
  const [target, setTarget] = useState<number | null>(null);
  const [dragLabel, setDragLabel] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedVersion, setSavedVersion] = useState(0);
  const [savedId, setSavedId] = useState<string | null>(initial.id === "nova" ? null : initial.id);
  const [link, setLink] = useState(initialLink);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const checks = useMemo(() => checkSurvey(survey), [survey]);
  const blocked = blockingSurveyChecks(checks);
  const dirty = version !== savedVersion;
  const full = survey.questions.length >= SURVEY_LIMITS.questions;
  const floor = survey.questions[0]?.kind === "nps" ? 1 : 0;
  const at = screens.indexOf(screen);
  const exit = `${NPS_BASE}/pesquisas` as Route;

  const show = (next: SurveyPreviewScreen) => {
    setScreen(next);
    setSelection(null);
  };

  const patchSurvey = (patch: Partial<Survey>, key?: string) => change((current) => ({ ...current, ...patch }), key);
  const patchThanks = (group: NpsGroup, patch: Partial<SurveyThanks>, key?: string) => change((current) => ({ ...current, thanks: { ...current.thanks, [group]: { ...current.thanks[group], ...patch } } }), key);

  /* ---------------------------------------------- perguntas ---------------------------------------------- */

  const place = (question: Question, index?: number) => {
    change((current) => insertQuestion(current, question, index));
    setScreen("form");
    setAnswering(false);
    setSelection({ kind: "question", id: question.id });
  };

  /** Clicar num tipo do painel: entra logo depois da pergunta selecionada, ou no fim da pesquisa. */
  const addQuestion = (kind: QuestionKind) => {
    if (full) return toast({ title: "Limite de perguntas", description: `Uma pesquisa leva até ${SURVEY_LIMITS.questions} perguntas. Pesquisa curta tem mais resposta.`, tone: "warning" });
    if (kind === "nps" && hasScore(survey)) return;
    const selected = selection?.kind === "question" ? survey.questions.findIndex((entry) => entry.id === selection.id) : -1;
    place(blankQuestion(kind), selected >= 0 ? selected + 1 : undefined);
  };

  const duplicate = (id: string) => {
    let created: string | null = null;
    change((current) => {
      const result = duplicateQuestion(current, id);
      created = result.id;
      return result.survey;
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
    const next = targetOf(event, floor);
    if (next === null) {
      if (!event.over) setTarget(null);
      return;
    }
    setTarget((current) => (current === next ? current : next));
  };

  const onDragEnd = (event: DragEndEvent) => {
    const where = targetOf(event, floor);
    setTarget(null);
    setDragLabel(null);
    if (where === null) return;
    const data = event.active.data.current as { type: string; id?: string; kind?: QuestionKind };
    if (data.type === "palette" && data.kind) {
      if (full || (data.kind === "nps" && hasScore(survey))) return;
      place(blankQuestion(data.kind), where);
    } else if (data.type === "question" && data.id) {
      const id = data.id;
      change((current) => moveQuestion(current, id, where));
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

  /** Salvar e ativar só passam com a conferência sem erro; se faltar algo, a etapa de ajustes mostra o quê. */
  const guard = (verb: string) => {
    setAttempted(true);
    if (blocked.length === 0) return true;
    setStep("settings");
    toast({ title: `Ainda não dá para ${verb}`, description: blocked[0].label, tone: "warning" });
    return false;
  };

  const persist = async (next: Survey) => {
    if (saving) return false;
    setSaving(true);
    const { id: _local, updatedAt: _at, updatedBy: _by, ...fields } = next;
    const result = await callAction(saveSurveyAction({ ...fields, id: savedId }));
    setSaving(false);
    if (!result.ok) {
      toast({ title: "Não deu para salvar", description: result.error, tone: "danger" });
      return false;
    }
    setSavedVersion(version);
    setLink(result.data.link);
    if (!savedId) {
      setSavedId(result.data.id);
      router.replace(`${NPS_BASE}/pesquisas/${result.data.id}` as Route);
    }
    return true;
  };

  const save = async () => {
    if (!guard("salvar")) return;
    if (await persist(survey)) toast({ title: "Pesquisa salva", description: survey.status === "active" ? "As mudanças já valem para os próximos envios." : "Ela segue fora do ar até você ativar.", tone: "success", feedback: false });
  };

  const changeStatus = async (status: SurveyStatus) => {
    if (status === "active" && !guard("ativar")) return;
    patchSurvey({ status });
    if (!(await persist({ ...survey, status }))) return patchSurvey({ status: survey.status });
    toast({ title: status === "active" ? "Pesquisa ativa" : "Pesquisa pausada", description: status === "active" ? "Os links passam a aceitar respostas." : "Os links param de aceitar respostas até reativar.", tone: "success", feedback: false });
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Link copiado", description: "Qualquer pessoa com ele pode responder.", tone: "success", feedback: false });
    } catch {
      toast({ title: "Link aberto", description: url, tone: "neutral" });
    }
  };

  const active = survey.status === "active";
  const archived = survey.status === "archived";
  const toggleStatus = () => changeStatus(active ? "paused" : "active");
  const leave = () => (dirty ? setLeaving(true) : router.push(exit));

  useFloatingActionsRegistration(
    mobile && !leaving
      ? step === "content"
        ? {
            primary: { label: "Continuar", icon: <ArrowRightIcon weight="bold" />, onClick: () => setStep("settings") },
            extras: [{ label: answering ? "Voltar a editar" : "Responder como o cliente", icon: <HandTapIcon weight="bold" />, onClick: () => setAnswering(!answering) }],
            cancel: { label: "Sair do construtor", onClick: leave },
          }
        : {
            primary: { label: "Salvar", icon: <CheckIcon weight="bold" />, onClick: () => void save() },
            extras: [...(archived ? [] : [{ label: active ? "Pausar a pesquisa" : "Ativar a pesquisa", icon: active ? <PauseIcon weight="bold" /> : <PlayIcon weight="bold" />, onClick: () => void toggleStatus() }]), { label: "Voltar para o conteúdo", icon: <ArrowLeftIcon weight="bold" />, onClick: () => setStep("content") }],
            cancel: { label: "Sair do construtor", onClick: leave },
          }
      : null,
  );

  const page = (
    <SurveyPage
      key={answering ? "answering" : "editing"}
      survey={survey}
      screen={screen}
      onScreen={answering ? setScreen : show}
      organization={organization}
      editing={answering ? undefined : { selection, target, onSelect: setSelection, onDuplicate: duplicate, onRemove: remove }}
    />
  );

  return (
    <div className={styles.editor}>
      {!mobile && (
        <HeaderSlot position="action">
          {step === "content" ? (
            <>
              <HeaderAction variant="secondary" label="Sair" icon={XIcon} onClick={leave} />
              <HeaderAction variant="secondary" label="Salvar" icon={CheckIcon} loading={saving} onClick={() => void save()} />
              <HeaderAction label="Continuar" icon={ArrowRightIcon} onClick={() => setStep("settings")} />
            </>
          ) : (
            <>
              <HeaderAction variant="secondary" label="Voltar" icon={ArrowLeftIcon} onClick={() => setStep("content")} />
              {!archived && <HeaderAction variant="secondary" label={active ? "Pausar" : "Ativar"} icon={active ? PauseIcon : PlayIcon} onClick={() => void toggleStatus()} />}
              <HeaderAction label="Salvar" icon={CheckIcon} loading={saving} onClick={() => void save()} />
            </>
          )}
        </HeaderSlot>
      )}

      <StepBar label="Etapas da pesquisa" steps={steps} current={step} onChange={setStep} />

      {step === "settings" ? (
        <SurveySettings survey={survey} checks={checks} attempted={attempted} onSurvey={patchSurvey} link={link} onCopy={(url) => void copyLink(url)} />
      ) : (
        <DndContext id={dndId} sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragOver={follow} onDragMove={follow} onDragEnd={onDragEnd} onDragCancel={() => (setTarget(null), setDragLabel(null))}>
          <BuilderWorkspace>
            <SurveySidebar
              tab={tab}
              onTab={setTab}
              survey={survey}
              selection={answering ? null : selection}
              screen={screen}
              onScreen={show}
              onAdd={addQuestion}
              onSurvey={patchSurvey}
              onQuestion={(id, patch, key) => change((current) => updateQuestion(current, id, patch), key)}
              onThanks={patchThanks}
              onDuplicate={duplicate}
              onRemove={remove}
              onClose={() => setSelection(null)}
            />
            <BuilderStage
              label="A pesquisa"
              device={mobile ? "bare" : device}
              dock={
                <BuilderDock label="Visualização da pesquisa">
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
                    <IconButton label="Tela anterior" variant="ghost" size="sm" disabled={at === 0} onClick={() => show(screens[at - 1])}>
                      <CaretLeftIcon />
                    </IconButton>
                    <BuilderDockNote>{screenLabel(screen)}</BuilderDockNote>
                    <IconButton label="Próxima tela" variant="ghost" size="sm" disabled={at === screens.length - 1} onClick={() => show(screens[at + 1])}>
                      <CaretRightIcon />
                    </IconButton>
                  </BuilderDockGroup>
                  <BuilderDockGroup>
                    <Tooltip content={answering ? "Voltar a editar" : "Responder como o cliente"}>
                      <IconButton
                        label={answering ? "Voltar a editar" : "Responder como o cliente"}
                        variant={answering ? "secondary" : "ghost"}
                        size="sm"
                        aria-pressed={answering}
                        onClick={() => {
                          setAnswering(!answering);
                          setSelection(null);
                          setScreen("form");
                        }}
                      >
                        <HandTapIcon />
                      </IconButton>
                    </Tooltip>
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
              {mobile ? page : device === "desktop" ? <BrowserFrame address={address}>{page}</BrowserFrame> : <PhoneFrame bar={<PhoneAddress address={address} />}>{page}</PhoneFrame>}
            </BuilderStage>
          </BuilderWorkspace>
          <DragOverlay dropAnimation={null}>{dragLabel && <BuilderDragChip>{dragLabel}</BuilderDragChip>}</DragOverlay>
        </DndContext>
      )}

      <ConfirmDialog
        open={leaving}
        title="Sair sem salvar?"
        description="As mudanças desta pesquisa ainda não foram salvas e se perdem ao sair."
        confirmLabel="Sair sem salvar"
        cancelLabel="Continuar editando"
        onClose={() => setLeaving(false)}
        onConfirm={() => router.push(exit)}
      />
    </div>
  );
}
