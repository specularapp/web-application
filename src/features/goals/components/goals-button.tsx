"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { GoalsSummary } from "../summary";

/* A janela entra por importação dinâmica: ela nasce fechada e leva o formulário inteiro, que só importa a
   quem vai ajustar. */
const GoalsWindow = dynamic(() => import("./goals-window").then((module) => module.GoalsWindow), { loading: () => null });

export type GoalsButtonProps = { summary: GoalsSummary };

// O pé do bloco de metas, no botão de contorno de largura toda da casa, com os 44px da antiga barra de arrastar os
// pontos: abre a janela de ajuste em vez de levar a uma tela. Sem meta nenhuma ainda, o convite é definir.
export function GoalsButton({ summary }: GoalsButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="outline" radius="md" fullWidth aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {summary.goals.length === 0 ? "Definir metas" : "Ajustar metas"}
      </Button>
      {open && <GoalsWindow summary={summary} onClose={() => setOpen(false)} />}
    </>
  );
}
