"use client";

import styled from "@emotion/styled";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HeaderSlot } from "@/components/layout/app-header";
import { Avatar } from "@/components/ui/avatar";
import { Text } from "@/components/ui/text";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import type { DashboardLayout } from "../layout";
import { PERIOD_PARAM, type DashboardPeriod } from "../period-options";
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

/* A foto e o nome no começo do topo fixo, no lugar da trilha: o nome encurta por reticências antes de empurrar o
   resto do topo, e a foto não encolhe. */
const Identity = styled.span`
  display: inline-flex;
  gap: var(--space-2);
  align-items: center;
  min-width: 0;
  padding-inline-start: var(--space-1);

  & > :first-of-type {
    flex-shrink: 0;
  }
`;

// Cabeçalho do painel, todo no topo fixo: a foto e o nome no lugar da trilha (a pedido, 2026-12-07: "faça essa parte
// ficar no header lá em cima") e um só botão, o Ajustar, que abre a gaveta com o período e a grade (no lugar do
// período, da engrenagem e do criar: "tire criar e coloque ajustar para mudar a config, otimize espaço"). O período
// vai para a URL, que é de onde os blocos leem. O título da página fica para o leitor de tela.
export function DashboardHeader({ user, period, layout, demo = false }: DashboardHeaderProps) {
  const router = useRouter();
  /* O campo troca na hora, sem esperar o servidor refazer o painel; quando a URL muda por outro caminho (voltar,
     avançar), o que vem dela vale. */
  const [current, setCurrent] = useState(period);
  const [fromUrl, setFromUrl] = useState(period);
  if (fromUrl !== period) {
    setFromUrl(period);
    setCurrent(period);
  }

  const changePeriod = (next: DashboardPeriod) => {
    setCurrent(next);
    if (!demo) router.replace(`/dashboard?${PERIOD_PARAM}=${next}`, { scroll: false });
  };

  return (
    <>
      <VisuallyHidden as="h1">Painel</VisuallyHidden>
      <HeaderSlot position="identity">
        <Identity>
          <Avatar name={user.name} src={user.avatarUrl ?? undefined} seed={user.email ?? user.name} size="xs" />
          <Text as="span" variant="subheadline" weight="semibold" truncate>
            {user.name}
          </Text>
        </Identity>
      </HeaderSlot>
      <HeaderSlot position="action">
        <DashboardCustomizer layout={layout} period={current} onPeriodChange={changePeriod} />
      </HeaderSlot>
    </>
  );
}
