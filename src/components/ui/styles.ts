import { css, keyframes } from "@emotion/react";

export type ControlSize = "sm" | "md" | "lg";

export const popIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(var(--slide)) scale(0.97);
  }
`;

export const fadeIn = keyframes`
  from {
    opacity: 0;
  }
`;

export const fadeOut = keyframes`
  to {
    opacity: 0;
  }
`;

/* Gênio da lâmpada, na versão que o CSS alcança: a camada nasce menor e mais perto de quem a abriu
   (`--genie-x` e `--genie-y` dizem de onde) e cresce até o lugar com uma mola curta; ao fechar volta
   pelo mesmo caminho, mais rápido e sem mola, porque saída não pede atenção; em 200ms e com a curva de
   sair, porque em 120 e com a curva padrão sumia num tranco (2026-09-08). */
export const genieIn = keyframes`
  from {
    opacity: 0;
    transform: translate3d(var(--genie-x, 0px), var(--genie-y, 0px), 0) scale(0.9);
  }
`;

export const genieOut = keyframes`
  to {
    opacity: 0;
    transform: translate3d(var(--genie-x, 0px), var(--genie-y, 0px), 0) scale(0.94);
  }
`;

/* Entrada e saída de toda camada flutuante da casa, lidas de `data-state`. Quem monta a camada usa
   `usePresence`, que a mantém na tela até a saída terminar. Com movimento reduzido sobra só o fade:
   a regra é sobre deslocamento, e opacidade não desloca nada. */
export const layerMotion = css`
  &[data-state="open"] {
    animation: ${genieIn} var(--duration-base) var(--ease-spring) both;
  }

  &[data-state="closed"] {
    pointer-events: none;
    animation: ${genieOut} var(--duration-base) var(--ease-leave) both;
  }

  @media (prefers-reduced-motion: reduce) {
    &[data-state="open"] {
      animation: ${fadeIn} var(--duration-fast) linear both;
    }

    &[data-state="closed"] {
      animation: ${fadeOut} var(--duration-fast) linear both;
    }
  }
`;

/* Hover de todo controle da casa. A transição é assimétrica de propósito: entrar no hover leva o
   tempo base, para a cor chegar macia, e sair leva o tempo curto, para o ponteiro que passa por uma
   lista não deixar rastro. O clique afunda um fio e volta, que é o retorno tátil que o Mac dá. */
export const hoverMotion = css`
  transition:
    background-color var(--duration-fast) var(--ease-standard),
    color var(--duration-fast) var(--ease-standard),
    border-color var(--duration-fast) var(--ease-standard),
    box-shadow var(--duration-fast) var(--ease-standard),
    opacity var(--duration-fast) var(--ease-standard),
    transform var(--duration-fast) var(--ease-standard),
    scale var(--duration-fast) var(--ease-standard);

  @media (hover: hover) {
    &:hover {
      transition-duration: var(--duration-base);
    }
  }

  /* Em \`scale\`, a mesma propriedade do afundar de base de \`globals.css\`: as duas regras não se somam. */
  &:active:not(:disabled) {
    scale: 0.985;
    transition-duration: 60ms;
  }
`;

const controlFontSize: Record<ControlSize, string> = {
  sm: "var(--text-footnote)",
  md: "var(--text-subheadline)",
  lg: "var(--text-body)",
};

export const focusRing = css`
  @media (hover: hover) {
    &:focus-visible {
      outline: 2px solid var(--color-focus);
      outline-offset: 2px;
    }
  }
`;

export const disabledState = css`
  &:disabled,
  &[aria-disabled="true"] {
    opacity: 0.4;
    cursor: not-allowed;
  }
`;

/** As duas pontas apagadas, para a roda de escolha: o item do meio é o escolhido e os vizinhos somem. */
export const wheelFade = css`
  -webkit-mask-image: linear-gradient(to bottom, transparent, #000 var(--space-2), #000 calc(100% - var(--space-2)), transparent);
  mask-image: linear-gradient(to bottom, transparent, #000 var(--space-2), #000 calc(100% - var(--space-2)), transparent);
`;

const scrollFadeOut = keyframes`
  from {
    --scroll-fade: var(--space-6);
  }
  to {
    --scroll-fade: 0px;
  }
`;

const scrollFadeIn = keyframes`
  from {
    --scroll-fade-top: 0px;
  }
  to {
    --scroll-fade-top: var(--space-6);
  }
`;

/**
 * O degradê de lista que rola, **só onde ainda há lista escondida** (2026-10-25, a pedido): parada no topo, só
 * embaixo; no meio, nas duas pontas; no fim, só em cima. Quem mede é a própria rolagem (`animation-timeline`),
 * e cada ponta acende ou apaga nos primeiros e nos últimos 2rem: sem rolagem a linha do tempo fica inativa e a
 * máscara não corta nada, e o navegador sem suporte fica sem degradê, que é o lado seguro.
 */
export const verticalScrollFade = css`
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent,
    #000 var(--scroll-fade-top),
    #000 calc(100% - var(--scroll-fade)),
    transparent
  );
  mask-image: linear-gradient(to bottom, transparent, #000 var(--scroll-fade-top), #000 calc(100% - var(--scroll-fade)), transparent);
  animation:
    ${scrollFadeIn} linear both,
    ${scrollFadeOut} linear both;
  animation-timeline: scroll(self), scroll(self);
  animation-range:
    0 var(--space-8),
    calc(100% - var(--space-8)) 100%;
`;

export const controlMetrics = (size: ControlSize) => css`
  min-height: var(--control-height-${size});
  padding-inline: var(--control-padding-${size});
  font-size: ${controlFontSize[size]};

  @media (pointer: coarse) {
    min-height: max(var(--control-height-${size}), var(--touch-target));
  }
`;

const glyphRatio = 0.45;

export const fieldMetrics = (size: ControlSize) => css`
  min-height: var(--control-height-${size});
  padding-inline: var(--control-padding-${size});
  font-size: max(16px, ${controlFontSize[size]});

  @media (pointer: coarse) {
    min-height: max(var(--control-height-${size}), var(--touch-target));
  }
`;

export const controlSquare = (size: ControlSize) => css`
  width: var(--control-height-${size});
  height: var(--control-height-${size});
  padding: 0;

  @media (pointer: coarse) {
    width: max(var(--control-height-${size}), var(--touch-target));
    height: max(var(--control-height-${size}), var(--touch-target));
  }
`;

export const controlGlyph = (size: ControlSize) => css`
  width: calc(var(--control-height-${size}) * ${glyphRatio});
  height: calc(var(--control-height-${size}) * ${glyphRatio});
`;
