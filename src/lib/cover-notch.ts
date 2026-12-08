/**
 * O recorte da capa em volta de uma foto redonda que sobe sobre a borda de baixo dela, o mesmo desenho do `Profile`
 * (`profile.module.css`, `.profile[data-stats="aside"] > .cover`): um círculo maior que a foto, com as duas quinas onde
 * ele encontra a borda da capa arredondadas. A conta fica aqui para a folha do orçamento e o PDF dela desenharem o
 * mesmo recorte em outra escala (2026-12-07, a pedido: "o recorte igual temos no perfil").
 *
 * As medidas são em pixels da tela. O desenho devolvido tem a borda de baixo da capa em `y = height` e o centro da
 * foto em `x = width / 2`.
 */
export type CoverNotch = { width: number; height: number; path: string };

export function coverNotch({ photoRadius, ring, gap, lift, fillet }: { photoRadius: number; ring: number; gap: number; lift: number; fillet: number }): CoverNotch {
  /* O raio do recorte e quanto o centro da foto fica abaixo da borda da capa. */
  const radius = photoRadius + ring + gap;
  const drop = photoRadius - lift;
  /* A quina é um arco tangente à borda da capa e ao círculo: o centro dela fica a `radius + fillet` do centro do
     círculo e a `fillet` acima da borda. */
  const half = Math.sqrt((radius + fillet) ** 2 - (drop + fillet) ** 2);
  const height = radius - drop + 1;
  const centerY = height + drop;
  const reach = (half * radius) / (radius + fillet);
  const touchY = centerY - ((drop + fillet) * radius) / (radius + fillet);
  const n = (value: number) => Number(value.toFixed(3));

  return {
    width: n(half * 2),
    height: n(height),
    path: `M0 ${n(height)} A${fillet} ${fillet} 0 0 0 ${n(half - reach)} ${n(touchY)} A${radius} ${radius} 0 0 1 ${n(half + reach)} ${n(touchY)} A${fillet} ${fillet} 0 0 0 ${n(half * 2)} ${n(height)} Z`,
  };
}

/**
 * O recorte da folha do orçamento: a logo de 52px com o anel de 3px, 3px de folga
 * (eram 5; a pedido, "a distância do contorno da logo um pouco menor"), subindo 19px sobre o banner, e a
 * quina de 8px. O CSS da folha (`quote-document.module.css`) leva este mesmo desenho escrito, porque máscara em CSS
 * não lê função; mudar aqui pede mudar lá.
 */
export const QUOTE_NOTCH = { photoRadius: 26, ring: 3, gap: 3, lift: 19, fillet: 8 } as const;
