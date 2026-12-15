import { Topbar } from "@/components/layout/topbar";
import type { AiUsage } from "@/features/ai/summary";
import type { CalendarQuery } from "../list";
import type { CalendarScreenData } from "../queries";
import { CalendarBoard } from "./calendar-board";
import styles from "./calendar.module.css";

export function CalendarScreen({ ai, query, today, ...data }: CalendarScreenData & { ai: AiUsage; query: CalendarQuery; today: string }) {
  return (
    <div className={styles.screen}>
      <Topbar ai={ai} />
      <CalendarBoard {...data} query={query} today={today} />
    </div>
  );
}
