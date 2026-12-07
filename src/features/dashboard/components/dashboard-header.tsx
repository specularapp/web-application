"use client";

import { CalendarBlankIcon } from "@/components/ui/icon";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/ui/avatar";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import type { DashboardLayout } from "../layout";
import { dashboardPeriods, PERIOD_PARAM, type DashboardPeriod } from "../period-options";
import { DashboardCustomizer } from "./dashboard-customizer";

export type DashboardUser = { name: string; email: string | null; avatarUrl: string | null };

export type DashboardHeaderProps = {
  user: DashboardUser;
  period: DashboardPeriod;
  /** Ordem e visibilidade dos blocos, para a gaveta de personalizar. */
  layout: DashboardLayout;
  /** Guarda o período localmente em vez de escrever na URL do painel: é o formato da vitrine. */
  demo?: boolean;
};

// Cabeçalho do painel: a pessoa à esquerda, só a foto e o nome, centrados um no outro (a saudação saiu a pedido,
// 2026-12-07: "faça ficar apenas a foto e o nome alinhado ao meio no header"). O que ela faz todo dia sobe para o topo fixo, como nas
// listas: o período e a engrenagem no encaixe de visão, e criar orçamento como a ação principal. O período
// abre o menu de opções da casa com o escolhido marcado e vai para a URL, que é de onde os blocos do painel
// vão ler; a engrenagem abre a gaveta de personalizar a grade.
export function DashboardHeader({ user, period, layout, demo = false }: DashboardHeaderProps) {
  const router = useRouter();
  const [local, setLocal] = useState(period);
  const current = demo ? local : period;

  const changePeriod = (next: DashboardPeriod) => {
    if (demo) {
      setLocal(next);
      return;
    }
    router.replace(`/dashboard?${PERIOD_PARAM}=${next}`, { scroll: false });
  };

  return (
    <>
      <PageHeader
        compact
        leading={<Avatar name={user.name} src={user.avatarUrl ?? undefined} seed={user.email ?? user.name} size="md" />}
        title={user.name}
      />
      <HeaderSlot position="view">
        <DropdownMenu
          label="Período do painel"
          triggerLabel={`Período: ${dashboardPeriods.find((option) => option.value === current)?.label ?? ""}`}
          icon={<CalendarBlankIcon />}
          size="sm"
          sections={[
            {
              id: "periods",
              label: "Período",
              items: dashboardPeriods.map((option) => ({
                id: option.value,
                label: option.label,
                selected: option.value === current,
                onSelect: () => changePeriod(option.value),
              })),
            },
          ]}
        />
        <DashboardCustomizer layout={layout} />
      </HeaderSlot>
      <HeaderSlot position="action">
        <HeaderAction label="Criar orçamento" href="/orcamentos/novo" />
      </HeaderSlot>
    </>
  );
}
