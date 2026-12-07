"use client";

import { CardsIcon, ChatCircleTextIcon, CopySimpleIcon, FlagIcon, PlusIcon, StarIcon, TableIcon } from "@/components/ui/icon";
import { useMemo, useState } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, DataTableDate, DataTableEmptyValue, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { callAction } from "@/lib/action";
import { createFeedbackAction } from "../actions";
import { feedbackUrl } from "../share";
import type { ClientFeedback, ClientFeedbackStatus, FeedbackProjectOption } from "../summary";
import styles from "./feedbacks.module.css";

const status = {
  pending: { label: "Aguardando", tone: "warning" },
  submitted: { label: "Respondido", tone: "success" },
  closed: { label: "Encerrado", tone: "neutral" },
} as const;

const statusOrder: ClientFeedbackStatus[] = ["pending", "submitted", "closed"];

/* As estrelas da nota, cheias até ela: a mesma peça no cartão e na tabela. */
function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={className} role="img" aria-label={`${rating} de 5 estrelas`}>
      {Array.from({ length: 5 }, (_, index) => (
        <StarIcon key={index} aria-hidden="true" weight={index < rating ? "fill" : "regular"} />
      ))}
    </span>
  );
}

export function FeedbacksBoard({ initialFeedbacks, projects }: { initialFeedbacks: ClientFeedback[]; projects: FeedbackProjectOption[] }) {
  const { toast } = useToast();
  const [items, setItems] = useState(initialFeedbacks);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ClientFeedbackStatus | null>(null);
  /* Todo o que tem cartão tem tabela também (2026-12-06, a pedido); a tabela vem primeiro, como nas outras listas. */
  const [view, setView] = useState<"table" | "cards">("table");
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState<string | undefined>();
  const [title, setTitle] = useState("Como foi trabalhar conosco?");
  const [prompt, setPrompt] = useState("Sua avaliação nos ajuda a melhorar as próximas entregas.");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    return items.filter(
      (item) =>
        (!statusFilter || item.status === statusFilter) &&
        (!term || `${item.project.name} ${item.project.reference} ${item.reference}`.toLocaleLowerCase("pt-BR").includes(term)),
    );
  }, [items, search, statusFilter]);
  const filtering = Boolean(search) || statusFilter !== null;

  const copy = async (item: ClientFeedback, directUrl?: string) => {
    const url = directUrl ?? feedbackUrl(item.shareToken);
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Link de avaliação copiado", description: "Envie ao cliente para receber a nota e o comentário.", tone: "success" });
    } catch {
      toast({ title: "Link de avaliação", description: url, tone: "neutral" });
    }
  };

  const create = async () => {
    if (!projectId) { setError("Escolha um projeto."); return; }
    setPending(true);
    setError("");
    const result = await callAction(createFeedbackAction({ projectId, title, prompt }));
    setPending(false);
    if (!result.ok) { setError(result.error); return; }
    setItems((current) => [result.feedback, ...current.filter((item) => item.id !== result.feedback.id)]);
    setOpen(false);
    await copy(result.feedback, result.url);
  };

  const copyButton = (item: ClientFeedback) => (
    <Button size="sm" variant="ghost" iconStart={<CopySimpleIcon />} onClick={() => void copy(item)}>
      Copiar link
    </Button>
  );

  const columns: DataTableColumn<ClientFeedback>[] = [
    { id: "project", header: "Projeto", sortable: true, sortValue: (item) => item.project.name, cell: (item) => <DataTableTitle title={item.project.name} caption={item.project.reference} /> },
    {
      id: "status",
      header: "Situação",
      cell: (item) => (
        <Badge tone={status[item.status].tone} size="sm">
          {status[item.status].label}
        </Badge>
      ),
    },
    { id: "rating", header: "Nota", sortable: true, sortValue: (item) => item.rating ?? -1, cell: (item) => (item.rating ? <Stars rating={item.rating} className={styles.rating} /> : <DataTableEmptyValue />) },
    { id: "comment", header: "Comentário", hideBelow: "md", cell: (item) => (item.comment ? <span className={styles.comment}>{item.comment}</span> : <DataTableEmptyValue />) },
    { id: "respondent", header: "Respondido por", hideBelow: "lg", cell: (item) => item.respondentName ?? <DataTableEmptyValue /> },
    { id: "submittedAt", header: "Respondido em", sortable: true, hideBelow: "lg", sortValue: (item) => item.submittedAt, cell: (item) => (item.submittedAt ? <DataTableDate iso={item.submittedAt} /> : <DataTableEmptyValue />) },
    { id: "reference", header: "Referência", hideBelow: "lg", cell: (item) => item.reference },
  ];

  return (
    <div className={styles.board}>
      <PageToolbar
        search={{ value: search, onChange: setSearch, label: "Buscar avaliação", placeholder: "Buscar por projeto ou referência" }}
        filters={[
          {
            id: "status",
            label: "Situação",
            icon: FlagIcon,
            items: [
              { id: "status-all", label: "Todas as situações", selected: statusFilter === null, keepOpen: true, onSelect: () => setStatusFilter(null) },
              ...statusOrder.map((value) => ({
                id: `status-${value}`,
                label: status[value].label,
                count: items.filter((item) => item.status === value).length,
                selected: statusFilter === value,
                keepOpen: true,
                onSelect: () => setStatusFilter(value),
              })),
            ],
          },
        ]}
        activeFilters={statusFilter ? [{ id: "status", label: status[statusFilter].label, icon: FlagIcon, onClear: () => setStatusFilter(null) }] : []}
        view={{
          value: view,
          onChange: (next) => setView(next === "cards" ? "cards" : "table"),
          label: "Jeito de ver as avaliações",
          options: [
            { value: "table", label: "Tabela", icon: <TableIcon /> },
            { value: "cards", label: "Cartões", icon: <CardsIcon /> },
          ],
        }}
        action={<HeaderAction label="Nova avaliação" onClick={() => setOpen(true)} />}
      />
      {filtered.length === 0 ? (
        <EmptyState icon={ChatCircleTextIcon} title={filtering ? "Nenhuma avaliação encontrada" : "Nenhuma avaliação por aqui"} description={filtering ? "Tente outro projeto ou referência, ou tire o filtro de situação." : "Ao concluir um projeto, o link de avaliação será criado automaticamente."}>
          {!filtering && <Button size="sm" radius="md" iconStart={<PlusIcon />} onClick={() => setOpen(true)}>Criar avaliação</Button>}
        </EmptyState>
      ) : view === "table" ? (
        <DataTable label="Avaliações" rows={filtered} rowKey={(item) => item.id} columns={columns} actions={copyButton} />
      ) : (
        <div className={styles.grid}>
          {filtered.map((item) => (
            <Card key={item.id} as="article" title={item.project.name} icon={<ChatCircleTextIcon />} action={copyButton(item)}>
              <div className={styles.cardBody}>
                <div className={styles.row}><span>{item.project.reference}</span><Badge tone={status[item.status].tone} size="sm">{status[item.status].label}</Badge></div>
                {item.rating ? <Stars rating={item.rating} className={styles.rating} /> : <p>Aguardando a avaliação do cliente.</p>}
                {item.comment && <blockquote>{item.comment}</blockquote>}
                <div className={styles.meta}><span>{item.reference}</span>{item.respondentName && <span>Por {item.respondentName}</span>}</div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} label="Nova avaliação" size="md" surface="glass">
        <DialogHeader title="Nova avaliação" description="Um formulário curto para o cliente" onClose={() => setOpen(false)} />
        <div className={styles.form}>
          <Field label="Projeto" required error={!projectId ? error : undefined} revealError={Boolean(error) && !projectId}>
            <Select label="Projeto" searchable options={projects.map((project) => ({ value: project.id, label: `${project.name} ${project.reference}` }))} value={projectId} onChange={setProjectId} />
          </Field>
          <Field label="Título" required><Input value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} /></Field>
          <Field label="Mensagem" required error={error && projectId ? error : undefined} revealError={Boolean(error) && Boolean(projectId)}>
            <Textarea value={prompt} maxLength={500} onChange={(event) => setPrompt(event.target.value)} />
          </Field>
        </div>
        <DialogFooter mobile="always"><Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button><Button loading={pending} onClick={() => void create()}>Criar e copiar link</Button></DialogFooter>
      </Dialog>
    </div>
  );
}
