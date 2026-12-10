import { ViewTransition, type ReactNode } from "react";
import { LAYER_NAVIGATION } from "@/lib/page-transition";

/**
 * A troca de tela da casa (2026-12-09, a pedido: "deixe animações em abertura e transição de páginas bem suave e
 * rápido"), usada pelo `template.tsx` de cada área: a logada, a de entrada e a pública (2026-12-10). O template, ao
 * contrário do layout, nasce de novo a cada navegação, e é isso que dá à tela que sai e à que entra o par de animação
 * do `ViewTransition`: a velha some num instante e a nova sobe e aparece. O que fica no layout segue vivo e parado,
 * porque só o conteúdo tem nome na transição. As curvas e durações moram no CSS global, que também desliga tudo com
 * `prefers-reduced-motion`. Quem sai do menu do celular ou da busca não anima a página: a camada fechando já é a
 * transição (`LAYER_NAVIGATION`).
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ [LAYER_NAVIGATION]: "none", default: "page-enter" }}
      exit={{ [LAYER_NAVIGATION]: "none", default: "page-exit" }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
