import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dbMessage } from "@/lib/db/message";
import type { Database, Json } from "@/types/database";
import { flowFromStarter } from "./flow-catalog";
import type { SaveFlowInput } from "./flow-schemas";
import type { Flow, FlowEdge, FlowRecord, FlowRun, FlowRunStep, FlowStarterId, FlowStatus, FlowStep, FlowStepStats } from "./types";

/**
 * Os fluxos de conversa no banco (2026-12-06): listar, abrir, criar de um modelo, salvar a cópia de trabalho,
 * publicar, pôr no ar e pausar, duplicar, excluir e guardar as execuções do simulador. A RLS decide o acesso; o
 * serviço só monta e confere as regras que o banco não vê (o gatilho escolhido e ligado antes de publicar).
 */
export type FlowsClient = SupabaseClient<Database>;

/** O JSON que as colunas `jsonb` obrigatórias pedem: os passos e as ligações já foram fechados pelo zod. */
const json = (value: unknown) => value as NonNullable<Json>;

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const columns = "id, name, folder, status, steps, edges, published_steps, published_edges, published_at, entered, completed, stats, created_by_name, updated_at";

type Row = {
  id: string;
  name: string;
  folder: string;
  status: FlowStatus;
  steps: Json;
  edges: Json;
  published_steps: Json | null;
  published_edges: Json | null;
  published_at: string | null;
  entered: number;
  completed: number;
  stats: Json;
  created_by_name: string;
  updated_at: string;
};

const toFlow = (row: Row): Flow => ({
  id: row.id,
  name: row.name,
  folder: row.folder,
  status: row.status,
  steps: (row.steps as unknown as FlowStep[]) ?? [],
  edges: (row.edges as unknown as FlowEdge[]) ?? [],
  stats: (row.stats as unknown as Record<string, FlowStepStats>) ?? {},
  entered: row.entered,
  completed: row.completed,
  updatedAt: row.updated_at,
  publishedAt: row.published_at,
  createdBy: row.created_by_name || "Equipe",
});

/** A cópia de trabalho difere da publicada: há mudança esperando o "Publicar". */
const unpublishedOf = (row: Row) => row.published_at === null || JSON.stringify(row.steps) !== JSON.stringify(row.published_steps) || JSON.stringify(row.edges) !== JSON.stringify(row.published_edges);

export async function listFlows(client: FlowsClient, organizationId: string): Promise<Flow[]> {
  const { data, error } = await client.from("marketing_flows").select(columns).eq("organization_id", organizationId).order("updated_at", { ascending: false });
  if (error) return [];
  return (data ?? []).map((row) => toFlow(row as Row));
}

/** Os outros fluxos da equipe, só o id e o nome, para o passo de ir para outro fluxo. */
export async function listFlowOptions(client: FlowsClient, organizationId: string) {
  const { data } = await client.from("marketing_flows").select("id, name").eq("organization_id", organizationId).order("name");
  return data ?? [];
}

export async function getFlow(client: FlowsClient, organizationId: string, id: string): Promise<FlowRecord | null> {
  const [{ data }, { data: runs }] = await Promise.all([
    client.from("marketing_flows").select(columns).eq("organization_id", organizationId).eq("id", id).maybeSingle(),
    client.from("marketing_flow_runs").select("id, mode, status, contact, steps, created_at").eq("organization_id", organizationId).eq("flow_id", id).order("created_at", { ascending: false }).limit(30),
  ]);
  if (!data) return null;
  const row = data as Row;
  return {
    ...toFlow(row),
    unpublished: unpublishedOf(row),
    runs: (runs ?? []).map((run) => ({ id: run.id, at: run.created_at, mode: run.mode === "live" ? "live" : "test", status: run.status === "waiting" ? "waiting" : run.status === "stopped" ? "stopped" : "completed", contact: run.contact, steps: (run.steps as unknown as FlowRunStep[]) ?? [] })),
  };
}

export async function createFlow(client: FlowsClient, organizationId: string, user: { id: string; name: string }, starter: FlowStarterId): Promise<Result<{ id: string }>> {
  const draft = flowFromStarter(starter);
  const { data, error } = await client
    .from("marketing_flows")
    .insert({ organization_id: organizationId, name: draft.name, folder: draft.folder, steps: json(draft.steps), edges: json(draft.edges), created_by: user.id, created_by_name: user.name })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbMessage(error, "Não deu para criar o fluxo agora.") };
  return { ok: true, id: data.id };
}

/** Salva a cópia de trabalho; o que está no ar só muda no "Publicar". */
export async function saveFlow(client: FlowsClient, organizationId: string, input: SaveFlowInput): Promise<Result<{ unpublished: boolean; updatedAt: string }>> {
  const { data, error } = await client
    .from("marketing_flows")
    .update({ name: input.name, ...(input.folder ? { folder: input.folder } : {}), steps: json(input.steps), edges: json(input.edges) })
    .eq("organization_id", organizationId)
    .eq("id", input.id)
    .select(columns)
    .maybeSingle();
  if (error) return { ok: false, error: dbMessage(error, "Não deu para salvar o fluxo.") };
  if (!data) return { ok: false, error: "Esse fluxo não existe mais." };
  const row = data as Row;
  return { ok: true, unpublished: unpublishedOf(row), updatedAt: row.updated_at };
}

/** O que falta para publicar: o gatilho com o que faz o contato entrar, e ligado ao primeiro passo. */
export function publishIssue(steps: FlowStep[], edges: FlowEdge[]) {
  const trigger = steps.find((step) => step.data.kind === "trigger");
  if (!trigger || trigger.data.kind !== "trigger" || trigger.data.triggers.length === 0) return "Escolha no gatilho o que faz o contato entrar.";
  if (!edges.some((edge) => edge.from === trigger.id)) return "Ligue o gatilho ao primeiro passo do fluxo.";
  return null;
}

export async function publishFlow(client: FlowsClient, organizationId: string, id: string): Promise<Result<{ flow: FlowRecord }>> {
  const current = await getFlow(client, organizationId, id);
  if (!current) return { ok: false, error: "Esse fluxo não existe mais." };
  const issue = publishIssue(current.steps, current.edges);
  if (issue) return { ok: false, error: issue };
  const { error } = await client
    .from("marketing_flows")
    .update({ published_steps: json(current.steps), published_edges: json(current.edges), published_at: new Date().toISOString(), status: "live" })
    .eq("organization_id", organizationId)
    .eq("id", id);
  if (error) return { ok: false, error: dbMessage(error, "Não deu para publicar o fluxo.") };
  const flow = await getFlow(client, organizationId, id);
  return flow ? { ok: true, flow } : { ok: false, error: "Esse fluxo não existe mais." };
}

/** Põe no ar ou pausa; só o fluxo já publicado (o banco também recusa rascunho fora do rascunho). */
export async function setFlowStatus(client: FlowsClient, organizationId: string, id: string, status: "live" | "paused"): Promise<Result> {
  const { data, error } = await client.from("marketing_flows").update({ status }).eq("organization_id", organizationId).eq("id", id).not("published_at", "is", null).select("id").maybeSingle();
  if (error) return { ok: false, error: dbMessage(error, "Não deu para mudar a situação do fluxo.") };
  if (!data) return { ok: false, error: "Publique o fluxo antes de pôr no ar." };
  return { ok: true };
}

export async function duplicateFlow(client: FlowsClient, organizationId: string, user: { id: string; name: string }, id: string): Promise<Result<{ id: string }>> {
  const current = await getFlow(client, organizationId, id);
  if (!current) return { ok: false, error: "Esse fluxo não existe mais." };
  const { data, error } = await client
    .from("marketing_flows")
    .insert({ organization_id: organizationId, name: `${current.name} (cópia)`.slice(0, 80), folder: current.folder, steps: json(current.steps), edges: json(current.edges), created_by: user.id, created_by_name: user.name })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbMessage(error, "Não deu para duplicar o fluxo.") };
  return { ok: true, id: data.id };
}

export async function deleteFlows(client: FlowsClient, organizationId: string, ids: string[]): Promise<Result> {
  const { error } = await client.from("marketing_flows").delete().eq("organization_id", organizationId).in("id", ids);
  return error ? { ok: false, error: dbMessage(error, "Não deu para excluir agora.") } : { ok: true };
}

/** Guarda a conversa do simulador como execução de teste e mantém só as 30 mais novas do fluxo. */
export async function recordFlowRun(
  client: FlowsClient,
  organizationId: string,
  user: { id: string; name: string },
  input: { flowId: string; status: FlowRun["status"]; steps: FlowRunStep[] },
): Promise<Result<{ run: FlowRun }>> {
  const { data, error } = await client
    .from("marketing_flow_runs")
    .insert({ organization_id: organizationId, flow_id: input.flowId, mode: "test", status: input.status, contact: user.name, steps: json(input.steps), created_by: user.id })
    .select("id, created_at")
    .single();
  if (error || !data) return { ok: false, error: dbMessage(error, "Não deu para guardar o teste.") };
  const { data: old } = await client.from("marketing_flow_runs").select("id").eq("organization_id", organizationId).eq("flow_id", input.flowId).order("created_at", { ascending: false }).range(30, 200);
  if (old && old.length > 0) await client.from("marketing_flow_runs").delete().in("id", old.map((run) => run.id));
  return { ok: true, run: { id: data.id, at: data.created_at, mode: "test", status: input.status, contact: user.name, steps: input.steps } };
}
