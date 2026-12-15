import "server-only";
import { requireOrganization } from "@/features/organizations/context";
import { listPaymentConnections } from "./service";

export async function getPaymentsSettings() {
  const { supabase, organizationId, role } = await requireOrganization("/configuracoes/integracoes/recebimentos");
  return { connections: await listPaymentConnections(supabase, organizationId), canManage: role === "owner" || role === "admin" };
}
