import "server-only";
import { requireOrganization } from "@/features/organizations/context";
import { listPaymentTransactions } from "./reconcile";
import { listPaymentConnections } from "./service";

export async function getPaymentsSettings() {
  const { supabase, organizationId, role } = await requireOrganization("/configuracoes/integracoes/recebimentos");
  const [connections, transactions] = await Promise.all([listPaymentConnections(supabase, organizationId), listPaymentTransactions(supabase, organizationId)]);
  return { connections, transactions, canManage: role === "owner" || role === "admin" };
}
