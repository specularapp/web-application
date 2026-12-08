"use client";

import { DndContext, DragOverlay, PointerSensor, pointerWithin, rectIntersection, useSensor, useSensors, type CollisionDetection, type DragEndEvent, type DragMoveEvent, type DragOverEvent, type DragStartEvent } from "@dnd-kit/core";
import { ArrowClockwiseIcon, ArrowCounterClockwiseIcon, ArrowLeftIcon, ArrowRightIcon, CalendarDotsIcon, DesktopIcon, DeviceMobileIcon, LayoutIcon, PaperPlaneTiltIcon, XIcon } from "@/components/ui/icon";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { useFloatingActionsRegistration } from "@/components/layout/floating-actions";
import { BuilderDock, BuilderDockGroup, BuilderDragChip, BuilderStage, BuilderWorkspace } from "@/components/ui/builder";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { NameDialog } from "@/components/ui/name-dialog";
import { Select } from "@/components/ui/select";
import { StepBar } from "@/components/ui/step-bar";
import { Tooltip } from "@/components/ui/tooltip";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { createBlock, createRow } from "../email-blocks";
import { estimateReach, formatCount } from "../email-catalog";
import { blockingChecks, checkEmail } from "../email-checks";
import type { Block, EmailSettings, Row } from "../email-document";
import { appendBlock, duplicateBlock, duplicateRow, findBlock, findRow, insertBlock, insertRow, moveBlock, moveRow, removeBlock, removeRow, setRowLayout, updateBlock, updateRow, updateSettings } from "../email-operations";
import { renderEmail } from "../email-render";
import type { ContactList, EmailCampaign } from "../types";
import { IPhoneFrame, SafariFrame } from "./email-device-frames";
import { Canvas, type CanvasActions, type DropTarget } from "./email-editor-canvas";
import { Sidebar, type SidebarTab } from "./email-editor-sidebar";
import styles from "./email-editor.module.css";
import { EmailSend, type EmailMeta } from "./email-send";
import { useEmailDoc, type Selection } from "./use-email-doc";

export type EmailEditorProps = {
  campaign: EmailCampaign;
  lists: ContactList[];
  /** Sai do editor. O rascunho já foi entregue por `onSave` quando havia mudança. */
  onBack: () => void;
  onSave: (campaign: EmailCampaign) => void;
  onSaveAsTemplate: (campaign: EmailCampaign, name: string) => void;
  onSchedule: (campaign: EmailCampaign, at: string) => void;
  onSend: (campaign: EmailCampaign) => void;
};

type EditorStep = "content" | "send";

const steps: { id: EditorStep; label: string; hint: string }[] = [
  { id: "content", label: "Conteúdo", hint: "Monte o e-mail com linhas e blocos" },
  { id: "send", label: "Envio", hint: "Assunto, remetente, público e conferência" },
];

const timeOptions = Array.from({ length: 27 }, (_, index) => {
  const minutes = 7 * 60 + index * 30;
  const value = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  return { value, label: value };
});

/* Cada coisa arrastada só cai no que aceita: bloco em coluna ou bloco, linha entre linhas. Entre vários alvos
   debaixo do ponteiro, ganha o bloco (o mais específico) sobre a coluna. */
const collision: CollisionDetection = (args) => {
  const type = args.active.data.current?.type as string | undefined;
  const accept = type === "row" || type === "palette-row" ? "row" : "block";
  const containers = args.droppableContainers.filter((container) => container.data.current?.accept === accept);
  const hits = pointerWithin({ ...args, droppableContainers: containers });
  const found = hits.length > 0 ? hits : rectIntersection({ ...args, droppableContainers: containers });
  const pointer = args.pointerCoordinates;
  /* No vão entre dois blocos o ponteiro está só na coluna: em vez de mirar a coluna inteira (o indicador pulava
     para o fim dela e voltava, piscando), mira o bloco mais perto na altura do ponteiro. */
  if (accept === "block" && pointer && !found.some((hit) => String(hit.id).startsWith("drop-block"))) {
    const column = found.find((hit) => String(hit.id).startsWith("drop-col"));
    const columnId = column && containers.find((container) => container.id === column.id)?.data.current?.columnId;
    if (columnId) {
      const nearest = containers
        .filter((container) => String(container.id).startsWith("drop-block") && container.data.current?.columnId === columnId)
        .map((container) => {
          const rect = args.droppableRects.get(container.id);
          return { id: container.id, distance: rect ? Math.abs(rect.top + rect.height / 2 - pointer.y) : Infinity };
        })
        .toSorted((a, b) => a.distance - b.distance)[0];
      if (nearest && Number.isFinite(nearest.distance)) return [{ id: nearest.id }];
    }
  }
  return found.toSorted((a, b) => Number(String(b.id).startsWith("drop-block")) - Number(String(a.id).startsWith("drop-block")));
};

const sameTarget = (a: DropTarget, b: DropTarget) => a === b || (a !== null && b !== null && a.type === b.type && a.index === b.index && (a.type === "row" || (b.type === "block" && a.columnId === b.columnId)));

/** Onde soltar, pela altura do ponteiro sobre o alvo: na metade de cima entra antes, na de baixo depois. */
function targetOf(event: DragOverEvent | DragMoveEvent | DragEndEvent, rows: Row[]): DropTarget {
  const { over, active } = event;
  if (!over) return null;
  const data = over.data.current as { accept: string; columnId?: string; index: number } | undefined;
  if (!data) return null;
  const start = (event.activatorEvent as PointerEvent | undefined)?.clientY ?? 0;
  const pointer = start + event.delta.y;
  const below = pointer > over.rect.top + over.rect.height / 2;
  const type = active.data.current?.type as string;
  if (type === "row" || type === "palette-row") {
    if (String(over.id) === "drop-end") return { type: "row", index: rows.length };
    return { type: "row", index: data.index + (below ? 1 : 0) };
  }
  if (!data.columnId) return null;
  if (String(over.id).startsWith("drop-col")) return { type: "block", columnId: data.columnId, index: data.index };
  return { type: "block", columnId: data.columnId, index: data.index + (below ? 1 : 0) };
}

// O editor do e-mail em duas etapas, na faixa de etapas da casa: em Conteúdo, o painel à esquerda (blocos,
// linhas, ajustes e as propriedades do que estiver selecionado) e o e-mail no meio, editável no lugar, dentro da
// moldura do aparelho (computador ou celular); em Envio, o assunto, o remetente, o público e a conferência. Arrastar ou clicar adiciona,
// o texto edita direto e tudo desfaz com Ctrl+Z. As ações moram no topo padrão. Nada sai de verdade: salvar,
// agendar e enviar só mexem na lista da tela até o domínio existir no banco.
export function EmailEditor({ campaign, lists, onBack, onSave, onSaveAsTemplate, onSchedule, onSend }: EmailEditorProps) {
  const dndId = useId();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const { doc, change, undo, redo, canUndo, canRedo, version } = useEmailDoc(campaign.doc);
  const [meta, setMeta] = useState<EmailMeta>({ name: campaign.name, subject: campaign.subject, preheader: campaign.preheader, fromName: campaign.fromName, fromEmail: campaign.fromEmail, audience: campaign.audience });
  const [metaDirty, setMetaDirty] = useState(false);
  const [step, setStep] = useState<EditorStep>("content");
  const [selection, setSelection] = useState<Selection>(null);
  const [tab, setTab] = useState<SidebarTab>("content");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [target, setTarget] = useState<DropTarget>(null);
  const [dragLabel, setDragLabel] = useState<string | null>(null);
  const [templating, setTemplating] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const draft = useMemo<EmailCampaign>(() => ({ ...campaign, ...meta, name: meta.name.trim() || "E-mail sem título", doc }), [campaign, meta, doc]);
  const dirty = version > 0 || metaDirty;
  const reach = estimateReach(lists, meta.audience);
  const checks = useMemo(() => checkEmail(draft), [draft]);
  const blocked = blockingChecks(checks).length > 0;
  const mailMeta = { subject: meta.subject, preheader: meta.preheader, fromName: meta.fromName, fromEmail: meta.fromEmail };
  const html = useMemo(() => (step === "send" ? renderEmail(doc, { subject: meta.subject, preheader: meta.preheader }) : ""), [step, doc, meta.subject, meta.preheader]);

  const patchMeta = (patch: Partial<EmailMeta>) => {
    setMeta((current) => ({ ...current, ...patch }));
    setMetaDirty(true);
  };

  const leave = useCallback(() => {
    if (dirty) onSave(draft);
    onBack();
  }, [dirty, draft, onBack, onSave]);

  /* ---------------------------------------------- seleção ---------------------------------------------- */

  const selectedBlock = selection?.kind === "block" ? (findBlock(doc, selection.id)?.block ?? null) : null;
  const selectedRow = selection?.kind === "row" ? findRow(doc, selection.id) : null;

  const actions: CanvasActions = useMemo(
    () => ({
      select: setSelection,
      changeBlock: (id, patch, key) => change((current) => updateBlock(current, id, patch), key),
      duplicateBlock: (id) => {
        let created: string | null = null;
        change((current) => {
          const result = duplicateBlock(current, id);
          created = result.id;
          return result.doc;
        });
        if (created) setSelection({ kind: "block", id: created });
      },
      removeBlock: (id) => {
        change((current) => removeBlock(current, id));
        setSelection(null);
      },
      duplicateRow: (id) => {
        let created: string | null = null;
        change((current) => {
          const result = duplicateRow(current, id);
          created = result.id;
          return result.doc;
        });
        if (created) setSelection({ kind: "row", id: created });
      },
      removeRow: (id) => {
        change((current) => removeRow(current, id));
        setSelection(null);
      },
      moveRow: (id, direction) =>
        change((current) => {
          const index = current.rows.findIndex((row) => row.id === id);
          return moveRow(current, id, direction === 1 ? index + 2 : index - 1);
        }),
    }),
    [change],
  );

  /** Clicar num bloco do painel: entra logo depois do que está selecionado, ou numa linha nova no fim. */
  const addBlock = (label: string) => {
    const block = createBlock(label);
    change((current) => {
      if (selection?.kind === "block") {
        const found = findBlock(current, selection.id);
        if (found) return insertBlock(current, found.column.id, block, found.index + 1);
      }
      if (selection?.kind === "row") {
        const row = findRow(current, selection.id);
        if (row) return insertBlock(current, row.columns[0].id, block);
      }
      return appendBlock(current, block);
    });
    setSelection({ kind: "block", id: block.id });
  };

  const addRow = (layout: number[]) => {
    const row = createRow(layout);
    change((current) => {
      const index = selection?.kind === "row" ? current.rows.findIndex((item) => item.id === selection.id) + 1 : current.rows.length;
      return insertRow(current, row, index);
    });
    setSelection({ kind: "row", id: row.id });
  };

  /* ---------------------------------------------- arrastar ---------------------------------------------- */

  const onDragStart = (event: DragStartEvent) => setDragLabel((event.active.data.current?.label as string) ?? null);

  /* O alvo acompanha o ponteiro a cada movimento e só troca quando muda de verdade, para a linha não piscar
     entre renderizações. Fora do e-mail não há onde cair: a linha some, e soltar ali não faz nada. */
  const follow = (event: DragOverEvent | DragMoveEvent) => {
    const next = targetOf(event, doc.rows);
    if (!next) {
      if (!event.over) setTarget(null);
      return;
    }
    setTarget((current) => (sameTarget(current, next) ? current : next));
  };

  const onDragEnd = (event: DragEndEvent) => {
    const where = targetOf(event, doc.rows);
    setTarget(null);
    setDragLabel(null);
    if (!where) return;
    const data = event.active.data.current as { type: string; id?: string; label?: string; layout?: number[] };
    if (where.type === "row") {
      if (data.type === "palette-row" && data.layout) {
        const row = createRow(data.layout);
        change((current) => insertRow(current, row, where.index));
        setSelection({ kind: "row", id: row.id });
      } else if (data.type === "row" && data.id) {
        const id = data.id;
        change((current) => moveRow(current, id, where.index));
      }
      return;
    }
    if (data.type === "palette-block" && data.label) {
      const block = createBlock(data.label);
      change((current) => insertBlock(current, where.columnId, block, where.index));
      setSelection({ kind: "block", id: block.id });
    } else if (data.type === "block" && data.id) {
      const id = data.id;
      change((current) => moveBlock(current, id, where.columnId, where.index));
    }
  };

  /* ---------------------------------------------- teclado ---------------------------------------------- */

  useEffect(() => {
    if (step !== "content") return;
    const onKey = (event: KeyboardEvent) => {
      const element = event.target instanceof Element ? event.target : null;
      const typing = Boolean(element?.closest("input, textarea, select, [contenteditable='true']"));
      const inDialog = Boolean(element?.closest("[role='dialog']"));
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (mod && key === "z" && !typing) {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (mod && key === "y" && !typing) {
        event.preventDefault();
        redo();
      } else if (mod && key === "s") {
        event.preventDefault();
        onSave(draft);
      } else if (event.key === "Escape" && !typing && !inDialog) {
        setSelection(null);
      } else if ((event.key === "Delete" || event.key === "Backspace") && !typing && !inDialog && selection) {
        event.preventDefault();
        if (selection.kind === "block") actions.removeBlock(selection.id);
        else actions.removeRow(selection.id);
      } else if (mod && key === "d" && !typing && selection) {
        event.preventDefault();
        if (selection.kind === "block") actions.duplicateBlock(selection.id);
        else actions.duplicateRow(selection.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, undo, redo, onSave, draft, selection, actions]);

  /* ---------------------------------------------- envio ---------------------------------------------- */

  /** Agendar e enviar só abrem com a conferência sem erro; se faltar algo, a etapa de envio mostra o quê. */
  const guard = (next: () => void) => {
    setAttempted(true);
    if (blocked) {
      setStep("send");
      return;
    }
    next();
  };

  useFloatingActionsRegistration(
    mobile && !scheduling && !confirming && !templating
      ? step === "content"
        ? {
            primary: { label: "Continuar", icon: <ArrowRightIcon weight="bold" />, onClick: () => setStep("send") },
            extras: [{ label: "Salvar como modelo", icon: <LayoutIcon weight="bold" />, onClick: () => setTemplating(true) }],
            cancel: { label: "Sair do editor", onClick: leave },
          }
        : {
            primary: { label: "Enviar", icon: <PaperPlaneTiltIcon weight="bold" />, onClick: () => guard(() => setConfirming(true)) },
            extras: [
              { label: "Agendar", icon: <CalendarDotsIcon weight="bold" />, onClick: () => guard(() => setScheduling(true)) },
              { label: "Voltar para o conteúdo", icon: <ArrowLeftIcon weight="bold" />, onClick: () => setStep("content") },
            ],
            cancel: { label: "Sair do editor", onClick: leave },
          }
      : null,
  );

  /* No celular não cabe um aparelho dentro do aparelho: o e-mail ocupa a largura da tela, já no desenho de celular. */
  const canvas = <Canvas doc={doc} selection={selection} actions={actions} target={target} device={mobile ? "mobile" : device} bare={mobile} onAddRow={() => addRow([1])} />;

  return (
    <div className={styles.screen}>
      {!mobile && (
        <HeaderSlot position="action">
          {step === "content" ? (
            <>
              <HeaderAction variant="secondary" label="Sair" icon={XIcon} onClick={leave} />
              <HeaderAction variant="secondary" label="Modelo" icon={LayoutIcon} onClick={() => setTemplating(true)} />
              <HeaderAction label="Continuar" icon={ArrowRightIcon} onClick={() => setStep("send")} />
            </>
          ) : (
            <>
              <HeaderAction variant="secondary" label="Voltar" icon={ArrowLeftIcon} onClick={() => setStep("content")} />
              <HeaderAction variant="secondary" label="Agendar" icon={CalendarDotsIcon} onClick={() => guard(() => setScheduling(true))} />
              <HeaderAction label="Enviar" icon={PaperPlaneTiltIcon} onClick={() => guard(() => setConfirming(true))} />
            </>
          )}
        </HeaderSlot>
      )}

      <StepBar label="Etapas do e-mail" steps={steps} current={step} onChange={setStep} />

      {step === "send" ? (
        <EmailSend meta={meta} lists={lists} checks={checks} reach={reach} html={html} attempted={attempted} onChange={patchMeta} onEdit={() => setStep("content")} />
      ) : (
        <DndContext id={dndId} sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragOver={follow} onDragMove={follow} onDragEnd={onDragEnd} onDragCancel={() => (setTarget(null), setDragLabel(null))}>
          <BuilderWorkspace>
            <Sidebar
              tab={tab}
              onTab={setTab}
              doc={doc}
              selection={selection}
              selectedBlock={selectedBlock}
              selectedRow={selectedRow}
              onAddBlock={addBlock}
              onAddRow={addRow}
              onBlock={(patch: Partial<Block>, key?: string) => selectedBlock && change((current) => updateBlock(current, selectedBlock.id, patch), key)}
              onRow={(patch: Partial<Row>, key?: string) => selectedRow && change((current) => updateRow(current, selectedRow.id, patch), key)}
              onRowLayout={(layout) => selectedRow && change((current) => setRowLayout(current, selectedRow.id, layout))}
              onSettings={(patch: Partial<EmailSettings>, key?: string) => change((current) => updateSettings(current, patch), key)}
              onDuplicate={() => selection && (selection.kind === "block" ? actions.duplicateBlock(selection.id) : actions.duplicateRow(selection.id))}
              onRemove={() => selection && (selection.kind === "block" ? actions.removeBlock(selection.id) : actions.removeRow(selection.id))}
              onClose={() => setSelection(null)}
            />
            <BuilderStage
              label="O e-mail"
              device={mobile ? "bare" : device}
              dock={
                <BuilderDock label="Visualização do e-mail">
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
              {mobile ? canvas : device === "desktop" ? <SafariFrame meta={mailMeta}>{canvas}</SafariFrame> : <IPhoneFrame meta={mailMeta}>{canvas}</IPhoneFrame>}
            </BuilderStage>
          </BuilderWorkspace>
          <DragOverlay dropAnimation={null}>{dragLabel && <BuilderDragChip>{dragLabel}</BuilderDragChip>}</DragOverlay>
        </DndContext>
      )}

      {templating && (
        <NameDialog
          open
          title="Salvar como modelo"
          description="O desenho fica na galeria, para criar outros e-mails a partir dele"
          initialValue={draft.name}
          onClose={() => setTemplating(false)}
          onSubmit={async (name) => {
            onSaveAsTemplate(draft, name);
            setTemplating(false);
            return undefined;
          }}
        />
      )}

      {scheduling && (
        <ScheduleDialog
          onClose={() => setScheduling(false)}
          onConfirm={(at) => {
            setScheduling(false);
            onSchedule(draft, at);
          }}
        />
      )}

      <ConfirmDialog
        open={confirming}
        title={`Enviar para ${formatCount(reach)} ${reach === 1 ? "contato" : "contatos"}?`}
        description={`“${draft.subject}” sai agora, de ${draft.fromName}. Depois de enviado, o e-mail não se edita mais e abre o relatório.`}
        confirmLabel="Enviar agora"
        pendingLabel="Enviando"
        tone="default"
        icon={<PaperPlaneTiltIcon weight="duotone" />}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onSend(draft);
        }}
      />
    </div>
  );
}

// O agendamento: o dia no calendário da casa e o horário numa lista de meia em meia hora, no fuso de São Paulo.
function ScheduleDialog({ onClose, onConfirm }: { onClose: () => void; onConfirm: (at: string) => void }) {
  const [today] = useState(() => new Date());
  const [day, setDay] = useState<Date | undefined>(undefined);
  const [time, setTime] = useState("09:00");
  const mobile = useMediaQuery(MOBILE_QUERY);
  const confirm = () => {
    if (!day) return;
    const [hours, minutes] = time.split(":").map(Number);
    const at = new Date(day);
    at.setHours(hours, minutes, 0, 0);
    onConfirm(at.toISOString());
  };
  useFloatingActionsRegistration(mobile ? { primary: { label: "Agendar", icon: <CalendarDotsIcon weight="bold" />, disabled: !day, onClick: confirm }, cancel: { label: "Cancelar", onClick: onClose } } : null);

  return (
    <Dialog open onClose={onClose} label="Agendar envio" size="sm" surface="solid">
      <DialogHeader title="Agendar envio" description="O e-mail sai sozinho no dia e na hora escolhidos" onClose={onClose} />
      <div className={styles.schedule}>
        <Field label="Dia" required>
          <DatePicker value={day} min={today} onChange={setDay} placeholder="Escolha o dia" />
        </Field>
        <Field label="Horário" required>
          <Select label="Horário" options={timeOptions} value={time} onChange={setTime} />
        </Field>
      </div>
      <DialogFooter>
        <Button variant="ghost" size="sm" radius="md" onClick={onClose}>
          Cancelar
        </Button>
        <Button size="sm" radius="md" iconStart={<CalendarDotsIcon />} disabled={!day} onClick={confirm}>
          Agendar
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
