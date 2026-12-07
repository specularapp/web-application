import "server-only";
import { requireOrganization } from "@/features/organizations/context";
import { getFlow, listFlowOptions, listFlows } from "./flow-service";
import type { Flow, FlowRecord } from "./types";

export async function getFlows(next = "/marketing/fluxos"): Promise<Flow[]> {
  const { supabase, organizationId } = await requireOrganization(next);
  return listFlows(supabase, organizationId);
}

export async function getFlowById(id: string, next = "/marketing/fluxos"): Promise<{ flow: FlowRecord; options: { id: string; name: string }[] } | null> {
  const { supabase, organizationId } = await requireOrganization(next);
  const [flow, options] = await Promise.all([getFlow(supabase, organizationId, id), listFlowOptions(supabase, organizationId)]);
  return flow ? { flow, options } : null;
}
