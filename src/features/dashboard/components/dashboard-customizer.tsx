"use client";

import styled from "@emotion/styled";
import { SlidersHorizontalIcon, XIcon } from "@/components/ui/icon";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import { Dialog } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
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
   quando a engrenagem é apertada. */
const DashboardBlocksList = dynamic(() => import("./dashboard-blocks-list").then((module) => module.DashboardBlocksList), { loading: () => null });

const Drawer = styled(Dialog)`
  --panel-line: 0.0375rem;
`;

const Header = styled.header`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-5);
  border-block-end: var(--panel-line) solid var(--color-border);
`;

const Close = styled.span`
  flex-shrink: 0;
  margin-inline-start: auto;
`;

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

// O "Ajustar" do topo abre a gaveta de personalizar o painel, na moldura da casa (no lugar do período, da engrenagem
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

      <Drawer open={open} onClose={() => setOpen(false)} label="Ajustar painel" size="sm" placement="end" surface="glass" scrim={false}>
        <Header>
          <Text as="h2" variant="headline" weight="semibold">
            Ajustar painel
          </Text>
          <Close>
            <IconButton label="Fechar" variant="ghost" size="sm" onClick={() => setOpen(false)}>
              <XIcon />
            </IconButton>
          </Close>
        </Header>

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
      </Drawer>
    </>
  );
}
