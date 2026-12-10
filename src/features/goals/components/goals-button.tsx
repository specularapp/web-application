"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { GoalsSummary } from "../summary";

/* A janela entra por importação dinâmica: ela nasce fechada e leva o formulário inteiro, que só importa a
   quem vai ajustar. */
const GoalsWindow = dynamic(() => import("./goals-window").then((module) => module.GoalsWindow), { loading: () => null });

export type GoalsButtonProps = { summary: GoalsSummary; variant?: ButtonProps["variant"]; fullWidth?: boolean };

// O atalho do bloco de metas: no contorno pequeno dos atalhos do painel, abre a janela de ajuste em vez de
// levar a uma tela. Sem meta nenhuma ainda, o convite é definir.
export function GoalsButton({ summary, variant = "outline", fullWidth }: GoalsButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant={variant} size="sm" radius="md" fullWidth={fullWidth} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {summary.goals.length === 0 ? "Definir metas" : "Ajustar"}
      </Button>
      {open && <GoalsWindow summary={summary} onClose={() => setOpen(false)} />}
    </>
  );
}
