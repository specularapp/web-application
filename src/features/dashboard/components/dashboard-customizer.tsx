"use client";

import { CalendarBlankIcon, EyeIcon, SlidersHorizontalIcon, SquaresFourIcon } from "@/components/ui/icon";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import { SegmentedWindow, WindowIdentity } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Text } from "@/components/ui/text";
import type { DashboardBlockId } from "../blocks";
import { saveDashboardLayout, type DashboardLayout } from "../layout-cookie";
import { dashboardPeriods, type DashboardPeriod } from "../period-options";
import styles from "./dashboard-customizer.module.css";

export type DashboardCustomizerProps = {
  layout: DashboardLayout;
  /** O período dos blocos, que mora aqui desde que saiu do topo (2026-12-07). */
  period: DashboardPeriod;
  onPeriodChange: (period: DashboardPeriod) => void;
};

/* A lista que arrasta entra por importação dinâmica (varredura de peso de 2026-09-08): ela carrega o
   `@dnd-kit`, quatro pacotes que somam 56 KB comprimidos, e o registro dos blocos com os oito ícones.
   No topo deste arquivo tudo isso viajava em toda carga do painel por causa de uma gaveta que nasce
   fechada. A `Dialog` não renderiza o conteúdo enquanto está fechada, então o pedaço só é buscado
   quando o Ajustar é apertado. */
const DashboardBlocksList = dynamic(() => import("./dashboard-blocks-list").then((module) => module.DashboardBlocksList), { loading: () => null });

// O "Ajustar" do topo abre a janela em segmentos das configurações (a pedido, 2026-12-07: "o ajustar no painel precisa
// ser nesse estilo", sobre a janela de domínio): na coluna, Período e Blocos, e "Mostrar todos" nas ações; no quadro, o
// que está valendo e o segmento escolhido. Cada mudança grava o cookie de preferência e refaz a árvore do servidor, que
// é quem monta a grade a partir dele, então a tela atrás se ajusta com a janela aberta.
export function DashboardCustomizer({ layout, period, onPeriodChange }: DashboardCustomizerProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(layout);
  const [, startTransition] = useTransition();

  const apply = (next: DashboardLayout) => {
    setCurrent(next);
    saveDashboardLayout(next);
    startTransition(() => router.refresh());
  };

  const toggle = (id: DashboardBlockId, visible: boolean) => {
    const hidden = visible ? current.hidden.filter((entry) => entry !== id) : [...current.hidden, id];
    apply({ ...current, hidden });
  };

  const shown = current.order.length - current.hidden.length;
  const periodLabel = dashboardPeriods.find((option) => option.value === period)?.label ?? "";

  return (
    <>
      <HeaderAction label="Ajustar painel" icon={SlidersHorizontalIcon} onClick={() => setOpen(true)} />

      <SegmentedWindow
        open={open}
        onClose={() => setOpen(false)}
        eyebrow="Painel"
        title="Ajustar painel"
        identity={
          <WindowIdentity
            media={<SlidersHorizontalIcon />}
            title="Ajustar painel"
            lines={[
              { icon: CalendarBlankIcon, label: periodLabel },
              { icon: SquaresFourIcon, label: `${shown} de ${current.order.length} blocos à vista` },
            ]}
          />
        }
        segments={[
          {
            id: "period",
            label: "Período",
            icon: CalendarBlankIcon,
            content: (
              <div className={styles.section}>
                <Select<DashboardPeriod> label="Período do painel" options={dashboardPeriods} value={period} onChange={onPeriodChange} />
              </div>
            ),
          },
          {
            id: "blocks",
            label: "Blocos",
            icon: SquaresFourIcon,
            count: shown,
            content: (
              <div className={styles.section}>
                <Text variant="footnote" tone="secondary">
                  Arraste para mudar a ordem e desligue o que não quer ver.
                </Text>
                <DashboardBlocksList order={current.order} hidden={current.hidden} onReorder={(order) => apply({ ...current, order })} onToggle={toggle} />
              </div>
            ),
          },
        ]}
        actions={[{ label: "Mostrar todos", icon: EyeIcon, disabled: current.hidden.length === 0, onClick: () => apply({ ...current, hidden: [] }) }]}
      />
    </>
  );
}
