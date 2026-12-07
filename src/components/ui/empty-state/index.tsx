import type { ReactNode } from "react";
import { rounded } from "@/lib/corners";
import { CalendarBlankIcon, FileIcon, MagnifyingGlassIcon, SlidersHorizontalIcon, TagIcon, UserIcon, type Icon } from "../icon";
import { Text } from "../text";
import styles from "./empty-state.module.css";

export type EmptyStateProps = {
  /** O glifo do que falta: o mesmo que o menu dá àquela página, para o vazio e a tela falarem a mesma língua. */
  icon: Icon;
  /** O que não existe, em uma linha curta. */
  title: string;
  /** Por que não existe e o que fazer, em uma frase. Aceita destaque, como o termo buscado em negrito. */
  description: ReactNode;
  /** `sm` para dentro de cartão, janela ou gaveta, onde o vazio de página inteira não cabe. */
  size?: "sm" | "md";
  /**
   * Os glifos de apoio que flutuam em volta do principal, na versão de página (até seis, na ordem em que pousam):
   * a busca e os filtros da tela, quando quem chama sabe quais são. Sem eles, vão os de qualquer lista.
   */
  satellites?: Icon[];
  /** O caminho de saída: criar o primeiro, limpar a busca, voltar. Sem isso o vazio só dá a notícia. */
  children?: ReactNode;
};

const DEFAULT_SATELLITES: Icon[] = [MagnifyingGlassIcon, SlidersHorizontalIcon, CalendarBlankIcon, FileIcon, TagIcon, UserIcon];

/* Quantos anéis e quantos glifos de apoio a arte desenha; as posições moram no CSS, por ordem. */
const RINGS = 4;
const MAX_SATELLITES = 6;

/**
 * O vazio de uma tela, igual em toda a aplicação: o glifo do que falta, o que não existe, por que não existe e **o
 * caminho de saída**. Um vazio sem saída é um beco: quem abre a tela pela primeira vez precisa do botão ali.
 *
 * **Dois tamanhos com composições diferentes**, e não o mesmo desenho encolhido. Em página cheia, a arte do refact
 * do FAST ERP (2026-12-06, a pedido: "quando uma tabela não tem dados ele monta um design bonito, pegue a ideia"):
 * anéis concêntricos que se dissolvem nas bordas, a ficha escura com o glifo da página no meio e os glifos de apoio
 * (a busca, os filtros, o que a lista costuma ter) pousando em volta e flutuando devagar. Em cartão o glifo vira um
 * sinal solto na frente do título, numa linha só, porque um bloco do painel não tem altura para a arte.
 *
 * Server Component com CSS Module, porque é desenho parado; quem tem clique são os botões que chegam por
 * `children`. As posições e os atrasos vêm por ordem, no CSS, e não por estilo em atributo, que a política de
 * conteúdo barra.
 */
export function EmptyState({ icon: Glyph, title, description, size = "md", satellites = DEFAULT_SATELLITES, children }: EmptyStateProps) {
  return (
    <div className={styles.empty} data-size={size} role="status">
      {size === "md" ? (
        <>
          <div className={styles.art} aria-hidden="true">
            <div className={styles.rings}>
              {Array.from({ length: RINGS }, (_, index) => (
                <span key={index} />
              ))}
            </div>
            {satellites.slice(0, MAX_SATELLITES).map((Satellite, index) => (
              <span key={index} className={styles.satellite} {...rounded("md")}>
                <Satellite />
              </span>
            ))}
            <span className={styles.tile} {...rounded("md")}>
              <Glyph />
            </span>
          </div>
          <Text as="p" variant="callout" weight="semibold" className={styles.title}>
            {title}
          </Text>
        </>
      ) : (
        <div className={styles.head}>
          <span className={styles.sign} aria-hidden="true">
            <Glyph />
          </span>
          <Text as="p" variant="callout" weight="semibold" className={styles.title}>
            {title}
          </Text>
        </div>
      )}

      <Text as="p" variant="footnote" tone="secondary" className={styles.line}>
        {description}
      </Text>

      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}
