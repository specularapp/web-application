"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * `identity` abre o topo, logo depois das setas, e toma o lugar da trilha quando a página o preenche (a foto e o nome
 * no painel); `view` fica logo depois da busca (o jeito de ver a lista); `action` fecha a fila (criar, enviar).
 */
export type HeaderSlotPosition = "identity" | "view" | "action";

type Targets = Record<HeaderSlotPosition, HTMLElement | null>;

type HeaderSlotValue = {
  targets: Targets;
  register: (position: HeaderSlotPosition, node: HTMLElement | null) => void;
};

const HeaderSlotContext = createContext<HeaderSlotValue | null>(null);

export function HeaderSlotProvider({ children }: { children: ReactNode }) {
  const [targets, setTargets] = useState<Targets>({ identity: null, view: null, action: null });
  const register = useCallback((position: HeaderSlotPosition, node: HTMLElement | null) => {
    setTargets((current) => (current[position] === node ? current : { ...current, [position]: node }));
  }, []);
  const value = useMemo(() => ({ targets, register }), [targets, register]);
  return <HeaderSlotContext.Provider value={value}>{children}</HeaderSlotContext.Provider>;
}

export function useHeaderSlotRegister() {
  return useContext(HeaderSlotContext)?.register;
}

export type HeaderSlotProps = {
  position?: HeaderSlotPosition;
  /** Desenha no lugar, e não no topo: é o caso de uma lista dentro de janela, de quem o topo não fala. */
  inline?: boolean;
  children: ReactNode;
};

/** Leva um controle da página para o topo fixo. Fora da concha da aplicação, desenha no lugar. */
export function HeaderSlot({ position = "action", inline = false, children }: HeaderSlotProps) {
  const value = useContext(HeaderSlotContext);
  if (!value || inline) return <>{children}</>;
  const target = value.targets[position];
  return target ? createPortal(children, target) : null;
}
