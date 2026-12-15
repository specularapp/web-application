import { Topbar } from "@/components/layout/topbar";
import type { GoalsSummary, MemberGoals } from "../summary";
import { GoalsBoard } from "./goals-board";
import styles from "./goals-page.module.css";

export function GoalsScreen({ summary, team }: { summary: GoalsSummary; team: MemberGoals }) {
  return (
    <div className={styles.screen}>
      <Topbar title="Metas" />
      <div className={styles.board}>
        <GoalsBoard summary={summary} team={team} />
      </div>
    </div>
  );
}
