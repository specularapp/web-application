import { DashboardGrid, type DashboardGridProps } from "./dashboard-grid";
import { DashboardHeader, type DashboardHeaderProps } from "./dashboard-header";
import styles from "./dashboard-screen.module.css";

export type DashboardScreenProps = DashboardHeaderProps & DashboardGridProps;

// A tela do painel inteira: a grade de blocos ocupando a tela, e o cabeçalho, que mora todo no topo fixo da concha
// (foto, nome e Ajustar), sem ocupar lugar aqui. É o que a página monta com dados do banco e a prévia monta com dados
// de exemplo.
export function DashboardScreen({
  finance,
  clients,
  tasks,
  team,
  challenge,
  quotes,
  achievements,
  layout,
  ...header
}: DashboardScreenProps) {
  return (
    <div className={styles.screen}>
      <DashboardHeader {...header} layout={layout} />
      <DashboardGrid
        finance={finance}
        clients={clients}
        tasks={tasks}
        team={team}
        challenge={challenge}
        quotes={quotes}
        achievements={achievements}
        layout={layout}
      />
    </div>
  );
}
