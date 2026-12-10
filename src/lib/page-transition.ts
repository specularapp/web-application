/**
 * Tipo da navegação que nasce de uma camada por cima da página: a tela cheia do menu no celular e a busca. A troca de
 * tela anima o conteúdo numa camada que o navegador desenha acima de tudo, então a página passava por cima do menu
 * que ainda fechava e da barra flutuante, e o menu sumia de um corte (2026-12-10). Com este tipo o template não anima
 * a página, e quem faz a transição é a própria camada fechando.
 *
 * Mora aqui, e não no menu, pelo mesmo motivo de `scroll.ts`: o template é Server Component e o menu é de cliente.
 */
export const LAYER_NAVIGATION = "layer";
