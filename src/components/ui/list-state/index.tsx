"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Icon } from "../icon";

/**
 * O que a barra da lista sabe e o vazio da tabela precisa: em que página está, o que foi buscado, quantos filtros
 * estão em vigor e com que glifos, como limpar tudo e qual é a ação de criar. A barra e a tabela são irmãs na
 * prancha, então o recado passa pela concha, como os encaixes do topo.
 */
export type ListState = {
  page?: { name: string; icon: Icon };
  term: string;
  filterCount: number;
  filterIcons: Icon[];
  clear: () => void;
  /** A ação principal da página, já no desenho de botão inteiro, para o vazio oferecer o mesmo caminho. */
  action?: ReactNode;
};

type ListStateValue = { state: ListState | null; publish: (state: ListState | null) => void };

const ListStateContext = createContext<ListStateValue | null>(null);

export function ListStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ListState | null>(null);
  const value = useMemo(() => ({ state, publish: setState }), [state]);
  return <ListStateContext.Provider value={value}>{children}</ListStateContext.Provider>;
}

/** O vazio da tabela lê daqui; fora da concha, ou sem barra na página, não há o que ler. */
export const useListState = () => useContext(ListStateContext)?.state ?? null;

/**
 * A barra publica o estado da lista. Só republica quando o que se lê muda (termo, contagem, página, glifos); limpar
 * e a ação são lidos na hora, do render mais recente, para nunca agir sobre um estado velho.
 */
export function usePublishListState(state: ListState | null) {
  const publish = useContext(ListStateContext)?.publish;
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  });
  const clear = useCallback(() => latest.current?.clear(), []);
  const signature = state ? [state.page?.name ?? "", state.term, state.filterCount, state.filterIcons.length, Boolean(state.action)].join("|") : "";

  useEffect(() => {
    if (!publish) return;
    const current = latest.current;
    publish(current ? { ...current, clear } : null);
  }, [publish, signature, clear]);

  useEffect(() => () => publish?.(null), [publish]);
}
