"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DatePicker } from "@/components/ui/date-picker";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { DurationPicker } from "@/components/ui/duration-picker";
import { Field } from "@/components/ui/field";
import { ArrowLeftIcon, DotsThreeIcon, PlusIcon, TrashIcon, UserCirclePlusIcon, WarningCircleIcon, XIcon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { Text } from "@/components/ui/text";
import { Textarea } from "@/components/ui/textarea";
import { draftOf, fieldsChanged, scheduleChanged, type EventDraft } from "../draft";
import { kindLabels, statusOf } from "../labels";
import {
  MAX_CHECKLIST,
  MAX_DURATION,
  MIN_DURATION,
  calendarKindValues,
  clockLabel,
  conflictsOf,
  durationLabel,
  eventSpan,
  newChecklistItem,
  openSlots,
  type CalendarChecklistItem,
  type CalendarClient,
  type CalendarEvent,
  type CalendarEventStatus,
  type CalendarPerson,
} from "../summary";
import { fromPickerDate, toPickerDate, weekdayLabel } from "./day-strip";
import styles from "./calendar.module.css";

const NO_CLIENT = "none";

const firstName = (name: string) => name.split(" ")[0] ?? name;

export type SaveResult = { ok: true } | { ok: false; error: string; field?: string };

type EventPanelProps = {
  /** O rascunho com que a ficha abre. A ficha é remontada a cada compromisso, então ele só vale na montagem. */
  initial: EventDraft;
  /** O compromisso gravado; nulo quando a ficha está agendando um novo. */
  event: CalendarEvent | null;
  /** Os compromissos da faixa carregada, para a ficha dizer com o que o horário bate. */
  events: CalendarEvent[];
  team: CalendarPerson[];
  viewer: CalendarPerson;
  clients: CalendarClient[];
  today: string;
  /** Os minutos de agora, para não sugerir horário que já passou. */
  nowMinute: number | null;
  /** Uma gravação de situação ou de conferência em curso. */
  busy: boolean;
  /** Fecha a ficha: descarta o novo ou volta à agenda no celular. */
  onClose: () => void;
  onSave: (draft: EventDraft) => Promise<SaveResult>;
  onChecklist: (event: CalendarEvent, checklist: CalendarChecklistItem[]) => void;
  onStatus: (event: CalendarEvent, status: CalendarEventStatus) => void;
  onDelete: (event: CalendarEvent) => Promise<void>;
};

export function EventPanel({ initial, event, events, team, viewer, clients, today, nowMinute, busy, onClose, onSave, onChecklist, onStatus, onDelete }: EventPanelProps) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<{ error: string; field?: string } | null>(null);
  const [newItem, setNewItem] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const dateId = useId();

  const set = (patch: Partial<EventDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setFailure(null);
  };

  const saved = useMemo(() => (event ? draftOf(event, viewer.id) : null), [event, viewer.id]);
  const dirty = saved ? fieldsChanged(draft, saved) : true;
  const rescheduled = saved ? scheduleChanged(draft, saved) : false;
  const status: CalendarEventStatus = event?.status ?? "scheduled";
  const checklist = event ? event.checklist : draft.checklist;

  const changeChecklist = (next: CalendarChecklistItem[]) => {
    if (event) onChecklist(event, next);
    else set({ checklist: next });
  };

  const patchItem = (id: string, patch: Partial<CalendarChecklistItem>) => changeChecklist(checklist.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)));
  const checked = checklist.filter((item) => item.done).length;

  const addItem = (submit: FormEvent) => {
    submit.preventDefault();
    const label = newItem.trim();
    if (!label || checklist.length >= MAX_CHECKLIST) return;
    changeChecklist([...checklist, newChecklistItem(label)]);
    setNewItem("");
  };

  const people = useMemo(() => new Map(team.map((person) => [person.id, person])), [team]);
  const client = draft.clientId ? (clients.find((entry) => entry.id === draft.clientId) ?? event?.client ?? null) : null;
  const involved = draft.peopleIds.flatMap((id) => people.get(id) ?? []);

  /* Só o que está marcado ocupa alguém: concluído e cancelado não disputam horário. */
  const slot = { id: draft.id ?? undefined, day: draft.day, start: draft.start, durationMinutes: draft.durationMinutes, peopleIds: [draft.ownerId, ...draft.peopleIds] };
  const conflicts = status === "scheduled" ? conflictsOf(events, slot) : [];
  const free = conflicts.length > 0 ? openSlots(events, slot, draft.day === today ? (nowMinute ?? 0) : 0) : [];
  const clash = conflicts[0];

  const save = async () => {
    if (draft.title.trim().length < 2) {
      setFailure({ error: "Dê um nome ao compromisso.", field: "title" });
      return;
    }
    setSaving(true);
    const result = await onSave(draft);
    setSaving(false);
    if (!result.ok) setFailure({ error: result.error, field: result.field });
  };

  const remove = async () => {
    if (!event) return;
    setDeleting(true);
    await onDelete(event);
    setDeleting(false);
    setConfirming(false);
  };

  const errorOf = (field: string) => (failure?.field === field ? failure.error : undefined);
  const looseError = failure && !["title", "location", "notes"].includes(failure.field ?? "") ? failure.error : null;

  return (
    <section className={styles.panel} aria-label="Detalhes do compromisso">
      <div className={styles.panelScroll}>
        <header className={styles.panelHead}>
          <div className={styles.panelTitle}>
            <Text as="h2" variant="headline">
              Detalhes do compromisso
            </Text>
            {event ? (
              <span>
                <Badge tone={statusOf(event).tone} size="sm">
                  {statusOf(event).label}
                </Badge>
              </span>
            ) : (
              <Text variant="footnote" tone="secondary">
                Ainda não agendado
              </Text>
            )}
          </div>
          <div className={styles.panelTools}>
            {event && (
              <DropdownMenu
                label="Opções do compromisso"
                triggerLabel={`Abrir opções de ${event.title}`}
                icon={<DotsThreeIcon weight="bold" />}
                searchable={false}
                sections={[{ id: "danger", items: [{ id: "delete", label: "Excluir compromisso", icon: TrashIcon, tone: "danger", onSelect: () => setConfirming(true) }] }]}
              />
            )}
            <span className={styles.back}>
              <IconButton label="Voltar à agenda" variant="ghost" size="sm" onClick={onClose}>
                <ArrowLeftIcon />
              </IconButton>
            </span>
          </div>
        </header>

        {client && (
          <div className={styles.person}>
            <Avatar name={client.name} src={client.avatarUrl ?? undefined} seed={client.id} size="md" />
            <div className={styles.personText}>
              <Text variant="subheadline" weight="semibold" truncate>
                {client.name}
              </Text>
              <Text variant="footnote" tone="secondary" truncate>
                {[client.company, client.email ?? client.phone].filter(Boolean).join(", ") || "Cliente"}
              </Text>
            </div>
          </div>
        )}

        <Field label="Título" required error={errorOf("title")} revealError={Boolean(errorOf("title"))}>
          <Input value={draft.title} maxLength={120} placeholder="Reunião de alinhamento" invalid={Boolean(errorOf("title"))} onChange={(change) => set({ title: change.target.value })} />
        </Field>

        <Field label="Tipo">
          <Select
            label="Tipo"
            value={draft.kind}
            onChange={(kind) => set({ kind })}
            options={calendarKindValues.map((kind) => {
              const Glyph = kindLabels[kind].icon;
              return { value: kind, label: kindLabels[kind].label, media: <Glyph aria-hidden="true" /> };
            })}
          />
        </Field>

        <Field label="Cliente">
          <Select
            label="Cliente"
            searchable
            searchPlaceholder="Buscar cliente"
            value={draft.clientId ?? NO_CLIENT}
            onChange={(value) => set({ clientId: value === NO_CLIENT ? null : value })}
            options={[
              { value: NO_CLIENT, label: "Sem cliente" },
              /* O cliente do compromisso pode ter sido desativado depois: ele segue na lista para a ficha não perder o nome. */
              ...[...clients, ...(event?.client && !clients.some((entry) => entry.id === event.client?.id) ? [event.client] : [])].map((entry) => ({
                value: entry.id,
                label: entry.name,
                caption: entry.company,
                media: <Avatar name={entry.name} src={entry.avatarUrl ?? undefined} seed={entry.id} size="xs" />,
              })),
            ]}
          />
        </Field>

        <Field label="Responsável">
          <Select
            label="Responsável"
            searchable={team.length > 6}
            value={draft.ownerId}
            onChange={(ownerId) => set({ ownerId, peopleIds: draft.peopleIds.filter((id) => id !== ownerId) })}
            options={team.map((person) => ({
              value: person.id,
              label: person.name,
              media: <Avatar name={person.name} src={person.avatarUrl ?? undefined} seed={person.id} size="xs" />,
            }))}
          />
        </Field>

        <div className={styles.group}>
          <span className={styles.groupLabel}>Envolvidos</span>
          <div className={styles.people}>
            {involved.map((person) => (
              <span key={person.id} className={styles.chip}>
                <Avatar name={person.name} src={person.avatarUrl ?? undefined} seed={person.id} size="xs" />
                <span>{firstName(person.name)}</span>
              </span>
            ))}
            <DropdownMenu
              label="Quem está envolvido"
              triggerLabel="Escolher quem está envolvido"
              triggerContent={
                <span className={styles.addPeople}>
                  <PlusIcon aria-hidden="true" />
                  {involved.length === 0 ? "Adicionar pessoas" : "Editar"}
                </span>
              }
              sections={[
                {
                  id: "people",
                  items: team
                    .filter((person) => person.id !== draft.ownerId)
                    .map((person) => ({
                      kind: "toggle" as const,
                      id: person.id,
                      label: person.name,
                      media: <Avatar name={person.name} src={person.avatarUrl ?? undefined} seed={person.id} size="xs" />,
                      checked: draft.peopleIds.includes(person.id),
                      onChange: (checked: boolean) => set({ peopleIds: checked ? [...draft.peopleIds, person.id] : draft.peopleIds.filter((id) => id !== person.id) }),
                    })),
                },
              ]}
            />
          </div>
        </div>

        <div className={styles.row}>
          <Field label="Data" id={dateId}>
            <DatePicker value={toPickerDate(draft.day)} onChange={(date) => date && set({ day: fromPickerDate(date) })} />
          </Field>
          <Field label="Hora">
            <DurationPicker clock label="Escolher a hora" value={draft.start} minuteStep={draft.start % 5 === 0 ? 5 : 1} display={clockLabel} onChange={(start) => set({ start })} />
          </Field>
        </div>

        <div className={styles.row}>
          <Field label="Duração">
            {/* A mesma roleta da hora, sem os dias: de zero a doze horas, e o que sai dos limites volta para eles. */}
            <DurationPicker
              hideDays
              label="Escolher a duração"
              value={draft.durationMinutes}
              hoursPerDay={MAX_DURATION / 60 + 1}
              minuteStep={draft.durationMinutes % 5 === 0 ? 5 : 1}
              display={durationLabel}
              onChange={(minutes) => set({ durationMinutes: Math.min(Math.max(minutes, MIN_DURATION), MAX_DURATION) })}
            />
          </Field>
          <Field label="Local" error={errorOf("location")} revealError={Boolean(errorOf("location"))}>
            <Input value={draft.location} maxLength={160} placeholder="Sala, endereço ou link" onChange={(change) => set({ location: change.target.value })} />
          </Field>
        </div>

        {clash && (
          <div className={styles.conflict} role="status">
            <div className={styles.conflictHead}>
              <WarningCircleIcon aria-hidden="true" />
              <div>
                <p className={styles.conflictTitle}>
                  Bate com {clash.title}, {clockLabel(eventSpan(clash).start)}
                  {conflicts.length > 1 ? ` e mais ${conflicts.length - 1}` : ""}
                </p>
                <p className={styles.conflictText}>Escolha um horário livre. Se mantiver este, as pessoas em comum ficam com dois compromissos na mesma hora.</p>
              </div>
            </div>
            <p className={styles.conflictText}>
              {free.length > 0 ? `Horários livres para ${durationLabel(draft.durationMinutes)}` : `Sem horário livre neste dia para ${durationLabel(draft.durationMinutes)}.`}
            </p>
            {free.length > 0 && (
              <div className={styles.openTimes}>
                {free.map((start) => (
                  <button key={start} type="button" className={styles.openTime} onClick={() => set({ start })}>
                    <strong>{clockLabel(start)}</strong>
                    <small>{draft.day === today ? "Hoje" : weekdayLabel(draft.day)}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* A conferência no molde das subtarefas da tarefa: a contagem com a barra no cabeçalho, e cada linha com a
            caixa, o item e quem cuida dele na ponta, o glifo apagado enquanto ninguém assumiu. */}
        <section className={styles.group} aria-label="Conferência">
          <div className={styles.listHead}>
            <Text as="h3" variant="callout" weight="semibold">
              Conferência
            </Text>
            {checklist.length > 0 && (
              <span className={styles.listCount}>
                <Text as="span" variant="footnote" tone="secondary">
                  {checked} de {checklist.length}
                </Text>
                <Progress value={checked} max={checklist.length} segments={checklist.length} size="xs" tone="success" className={styles.listProgress} />
              </span>
            )}
          </div>

          {checklist.length === 0 ? (
            <Text variant="footnote" tone="tertiary">
              Nenhum item. Liste o que não pode faltar.
            </Text>
          ) : (
            <ul className={styles.checklist}>
              {checklist.map((item) => {
                const assignee = item.assigneeId ? people.get(item.assigneeId) : undefined;
                return (
                  <li key={item.id} className={styles.checkItem} data-done={item.done || undefined}>
                    <Checkbox checked={item.done} disabled={busy} aria-label={item.done ? `Reabrir ${item.label}` : `Concluir ${item.label}`} onChange={(change) => patchItem(item.id, { done: change.target.checked })} />
                    <span className={styles.checkLabel} title={item.label}>
                      {item.label}
                    </span>
                    <span className={styles.assigns}>
                      <DropdownMenu
                        label={`Responsável por ${item.label}`}
                        triggerLabel={assignee ? `Responsável: ${assignee.name}. Trocar` : `Atribuir responsável a ${item.label}`}
                        triggerContent={
                          assignee ? (
                            <Avatar name={assignee.name} src={assignee.avatarUrl ?? undefined} seed={assignee.id} size="xs" />
                          ) : (
                            <UserCirclePlusIcon aria-hidden="true" className={styles.assign} />
                          )
                        }
                        sections={[
                          {
                            id: "people",
                            items: team.map((person) => ({
                              id: person.id,
                              label: person.name,
                              media: <Avatar name={person.name} src={person.avatarUrl ?? undefined} seed={person.id} size="xs" />,
                              selected: item.assigneeId === person.id,
                              onSelect: () => patchItem(item.id, { assigneeId: person.id }),
                            })),
                          },
                          ...(item.assigneeId ? [{ id: "none", items: [{ id: "none", label: "Sem responsável", icon: XIcon, onSelect: () => patchItem(item.id, { assigneeId: null }) }] }] : []),
                        ]}
                      />
                      <IconButton label={`Tirar ${item.label} da conferência`} variant="ghost" size="sm" disabled={busy} onClick={() => changeChecklist(checklist.filter((entry) => entry.id !== item.id))}>
                        <XIcon />
                      </IconButton>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {checklist.length < MAX_CHECKLIST && (
            <form className={styles.addItem} onSubmit={addItem}>
              <Input value={newItem} maxLength={120} placeholder="Novo item" aria-label="Novo item da conferência" onChange={(change) => setNewItem(change.target.value)} />
              <IconButton type="submit" label="Adicionar item à conferência" variant="outline" size="md" radius="md" disabled={busy || newItem.trim().length === 0}>
                <PlusIcon />
              </IconButton>
            </form>
          )}
        </section>

        <Field label="Observações" error={errorOf("notes")} revealError={Boolean(errorOf("notes"))}>
          <Textarea value={draft.notes} rows={3} maxLength={2000} placeholder="Pauta, contexto, o que não pode faltar" onChange={(change) => set({ notes: change.target.value })} />
        </Field>

        {looseError && (
          <p className={styles.formError} role="alert">
            {looseError}
          </p>
        )}
      </div>

      <footer className={styles.panelFoot}>
        {!event ? (
          <>
            <IconButton label="Descartar" variant="outline" size="md" radius="md" disabled={saving} onClick={onClose}>
              <TrashIcon />
            </IconButton>
            <span className={styles.footGrow}>
              <Button fullWidth size="md" radius="md" loading={saving} onClick={() => void save()}>
                Agendar
              </Button>
            </span>
          </>
        ) : dirty ? (
          <>
            <Button variant="ghost" size="md" radius="md" disabled={saving} onClick={() => saved && setDraft(saved)}>
              Desfazer
            </Button>
            <Button size="md" radius="md" loading={saving} onClick={() => void save()}>
              {rescheduled ? "Reagendar" : "Salvar"}
            </Button>
          </>
        ) : status === "scheduled" ? (
          <>
            <span className={styles.footStart}>
              <Button variant="ghost" size="md" radius="md" disabled={busy} onClick={() => onStatus(event, "canceled")}>
                Cancelar
              </Button>
            </span>
            <Button
              variant="outline"
              size="md"
              radius="md"
              disabled={busy}
              onClick={() => {
                const field = document.getElementById(dateId);
                field?.scrollIntoView({ block: "center" });
                field?.click();
              }}
            >
              Reagendar
            </Button>
            <Button size="md" radius="md" loading={busy} onClick={() => onStatus(event, "done")}>
              Finalizar
            </Button>
          </>
        ) : (
          <Button variant="outline" size="md" radius="md" loading={busy} onClick={() => onStatus(event, "scheduled")}>
            Reabrir
          </Button>
        )}
      </footer>

      {event && (
        <ConfirmDialog
          open={confirming}
          title="Excluir este compromisso?"
          description={`${event.title} sai da agenda de todos os envolvidos, com a conferência e as observações. Não dá para desfazer.`}
          confirmLabel="Excluir"
          pendingLabel="Excluindo"
          pending={deleting}
          onClose={() => setConfirming(false)}
          onConfirm={() => void remove()}
        />
      )}
    </section>
  );
}
