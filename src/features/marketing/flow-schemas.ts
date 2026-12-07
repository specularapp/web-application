import { z } from "zod";
import { flowStarters } from "./flow-catalog";
import type { FlowStarterId } from "./types";

/*
 * O zod dos fluxos de conversa (2026-12-06): o que chega do construtor é entrada de usuário e é fechado aqui, no
 * servidor. O desenho de cada passo é do construtor e muda com ele, então o zod fecha a casca (ids, tipo, posição,
 * nome) e o tamanho, e o banco limita o resto; as ligações precisam apontar para passos que existem e há um gatilho só.
 */

export const flowLimits = { name: 80, folder: 40, steps: 80, edges: 200, json: 400_000 } as const;

const stepKinds = ["trigger", "message", "input", "ai", "actions", "condition", "randomizer", "delay", "jump"] as const;

const id = z.string().trim().min(1).max(60);

const stepSchema = z.object({
  id,
  title: z.string().max(120),
  x: z.number().min(-100_000).max(100_000),
  y: z.number().min(-100_000).max(100_000),
  data: z.object({ kind: z.enum(stepKinds) }).passthrough(),
});

const edgeSchema = z.object({ id: z.string().trim().min(1).max(160), from: id, port: z.string().trim().min(1).max(80), to: id });

export const saveFlowSchema = z
  .object({
    id: z.uuid(),
    name: z.string().trim().min(1, "Dê um nome ao fluxo.").max(flowLimits.name),
    folder: z.string().trim().min(1).max(flowLimits.folder).optional(),
    steps: z.array(stepSchema).max(flowLimits.steps, "O fluxo passou do limite de passos."),
    edges: z.array(edgeSchema).max(flowLimits.edges, "O fluxo passou do limite de ligações."),
  })
  .superRefine((flow, ctx) => {
    if (JSON.stringify(flow.steps).length + JSON.stringify(flow.edges).length > flowLimits.json) ctx.addIssue({ code: "custom", message: "O fluxo ficou grande demais para salvar." });
    const ids = new Set(flow.steps.map((step) => step.id));
    if (ids.size !== flow.steps.length) ctx.addIssue({ code: "custom", message: "Há passos repetidos no fluxo." });
    if (flow.steps.filter((step) => step.data.kind === "trigger").length !== 1) ctx.addIssue({ code: "custom", message: "O fluxo precisa de um gatilho, e só um." });
    if (flow.edges.some((edge) => !ids.has(edge.from) || !ids.has(edge.to))) ctx.addIssue({ code: "custom", message: "Há uma ligação apontando para um passo que não existe." });
  });

export type SaveFlowInput = z.infer<typeof saveFlowSchema>;

export const createFlowSchema = z.object({ starter: z.enum(Object.keys(flowStarters) as [FlowStarterId, ...FlowStarterId[]]).default("blank") });

export const flowIdSchema = z.object({ id: z.uuid() });

export const flowStatusSchema = z.object({ id: z.uuid(), status: z.enum(["live", "paused"]) });

export const flowRunSchema = z.object({
  flowId: z.uuid(),
  status: z.enum(["completed", "waiting", "stopped"]),
  steps: z
    .array(z.object({ stepId: id, kind: z.enum(stepKinds), label: z.string().max(120), detail: z.string().max(300) }))
    .min(1)
    .max(120),
});
