"use client";

import styled from "@emotion/styled";
import { SlidersHorizontalIcon } from "@/components/ui/icon";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { Text } from "@/components/ui/text";
import type { DashboardBlockId } from "../blocks";
import { saveDashboardLayout, type DashboardLayout } from "../layout-cookie";
import { dashboardPeriods, type DashboardPeriod } from "../period-options";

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

const Scroll = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: var(--space-5);
  flex: 1;
  min-height: 0;
  padding: var(--space-4) var(--space-5) var(--space-5);
  overflow-y: auto;
  overscroll-behavior: contain;
`;

const Section = styled.section`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-2);
`;

// O "Ajustar" do topo abre a janela central de ajustar o painel, igual às das configurações (a pedido, 2026-12-07:
// "deixe o modal de ajustar painel central igual os outros modais que temos em configuracoes") (no lugar do período, da engrenagem
// e do criar, a pedido em 2026-12-07: "tire criar e coloque ajustar para mudar a config, otimize espaço"): primeiro o
// período dos blocos e depois a lista dos
// blocos na ordem da grade, cada um com a alça de arrastar para reordenar (ponteiro ou teclado) e o
// interruptor de mostrar. Cada mudança grava o cookie de preferência e refaz a árvore do servidor, que
// é quem monta a grade a partir dele, então a tela atrás se ajusta enquanto a gaveta está aberta.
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

  return (
    <>
      <HeaderAction label="Ajustar painel" icon={SlidersHorizontalIcon} onClick={() => setOpen(true)} />

      <Dialog open={open} onClose={() => setOpen(false)} label="Ajustar painel" size="sm" surface="solid">
        <DialogHeader title="Ajustar painel" description="O período e os blocos que aparecem no painel" onClose={() => setOpen(false)} />

        <Scroll>
          <Section>
            <Text as="h3" variant="subheadline" weight="semibold">
              Período
            </Text>
            <Select<DashboardPeriod> label="Período do painel" options={dashboardPeriods} value={period} onChange={onPeriodChange} />
          </Section>
          <Section>
            <Text as="h3" variant="subheadline" weight="semibold">
              Blocos
            </Text>
            <Text variant="footnote" tone="secondary">
              Arraste para mudar a ordem e desligue o que não quer ver. A grade se ajusta na hora.
            </Text>
            <DashboardBlocksList
              order={current.order}
              hidden={current.hidden}
              onReorder={(order) => apply({ ...current, order })}
              onToggle={toggle}
            />
          </Section>
        </Scroll>
      </Dialog>
    </>
  );
}
