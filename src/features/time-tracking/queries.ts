import "server-only";
import { cookies } from "next/headers";
import { getOrganizationContext } from "@/features/organizations/context";
import { getActiveTimeEntry } from "./service";
import { TIMER_POSITION_COOKIE, parseTimerPosition } from "./summary";

/* A concha desenha o cronômetro em toda página, inclusive no painel de quem acabou de se cadastrar e ainda
   não tem time: exigir o time aqui derrubava a concha inteira e a configuração inicial nunca aparecia. */
export async function getTimeTrackerData() {
  const [context, cookieStore] = await Promise.all([getOrganizationContext(), cookies()]);
  return {
    active: context ? await getActiveTimeEntry(context.supabase, context.organizationId, context.user.id) : null,
    position: parseTimerPosition(cookieStore.get(TIMER_POSITION_COOKIE)?.value),
  };
}
