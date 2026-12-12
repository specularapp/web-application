import { Logo } from "@/components/layout/logo";
import { BrandIcon } from "@/components/ui/brand-icon";
import type { SiteLocale } from "../locales";
import { CompareMotion } from "./compare-motion";
import { compareCopy } from "./compare.copy";
import styles from "./compare.module.css";

/* As ferramentas que a pessoa junta hoje para fazer o que o Specular faz sozinho, cada uma com o logo de verdade
   (`public/brands`), as mesmas do cartão "Um sistema no lugar de dez", e o lugar de cada uma em volta do centro, em
   fração da cena. O lugar mora aqui e no CSS (`data-tool`): aqui é de onde sai o fio que liga o logo à marca. */
const tools: { name: string; x: number; y: number }[] = [
  { name: "skills/hubspot", x: -34, y: -31 },
  { name: "canva", x: -13, y: -41 },
  { name: "skills/notion", x: 13, y: -41 },
  { name: "skills/stripe", x: 34, y: -31 },
  { name: "skills/googlesheets", x: -46, y: 0 },
  { name: "skills/trello", x: 46, y: 0 },
  { name: "skills/asana", x: -34, y: 31 },
  { name: "skills/zapier", x: -13, y: 41 },
  { name: "networks/behance", x: 13, y: 41 },
  { name: "networks/whatsapp", x: 34, y: 31 },
];

/**
 * "No lugar de dez ferramentas" (refeita em 2026-12-11, a pedido: "uma animação centralizada e minimalista com
 * scroll ... usando logos reais dos aplicativos", e depois "coloque mais efeito ... no final ficar apenas a logo da
 * Specular com o texto ao lado surgindo, sem o resto"). O título e o texto ao centro e, embaixo, uma cena só: os
 * logos das dez ferramentas soltos em volta da marca da Specular, cada um preso a ela por um fio, com a contagem
 * embaixo. A cena é enfeite e fica fora da árvore de acessibilidade; o conteúdo é o título e o texto.
 *
 * Sem movimento a cena é esta mesma, parada, com a frase "Dez em um". O `CompareMotion` prende a cena no meio da
 * tela e, conforme a página rola, puxa os logos um a um para dentro da marca, com a contagem descendo de dez até um
 * sistema; no fim tudo some e fica o logotipo da Specular, com o nome saindo de trás da marca.
 */
export function CompareSection({ locale }: { locale: SiteLocale }) {
  const { title, text, count, units } = compareCopy[locale];

  return (
    <section id="comparar" className={styles.root} aria-labelledby="site-comparar" data-compare="">
      <CompareMotion />
      <div className={styles.head}>
        <h2 id="site-comparar" className={styles.title} data-reveal="">
          {title}
        </h2>
        <p className={styles.lead} data-reveal="">
          {text}
        </p>
      </div>

      <div className={styles.track} data-compare-track="">
        <div className={styles.scene} aria-hidden="true" data-compare-scene="">
          <span className={styles.grid} data-compare-grid="" />
          <span className={styles.glow} data-compare-glow="" />
          <span className={styles.ring} data-compare-ring="" />
          <span className={styles.ring} data-outer="" data-compare-ring="" />

          {/* Os fios, do lugar de cada logo até o centro, em fração da cena: sem `viewBox`, o traço não estica. */}
          <svg className={styles.links}>
            {tools.map((tool) => (
              <line key={tool.name} x1={`${50 + tool.x}%`} y1={`${50 + tool.y}%`} x2="50%" y2="50%" data-compare-link="" />
            ))}
          </svg>

          {tools.map((tool, index) => (
            <span key={tool.name} className={styles.tool} data-tool={index} data-compare-tool="">
              <span className={styles.tile} data-compare-tile="">
                <BrandIcon name={tool.name} color />
              </span>
            </span>
          ))}

          <span className={styles.core} data-compare-core="">
            <span className={styles.pulse} data-compare-pulse="" />
            <span className={styles.pulse} data-compare-shock="" />
            <span className={styles.mark} data-compare-mark="">
              <Logo variant="icon" height={30} className={styles.glyph} />
            </span>
          </span>

          <p className={styles.tally} data-compare-tally="">
            {/* As duas frases ocupam o mesmo lugar, cada uma centrada na marca, e se trocam quando a última
                ferramenta entra. A contagem só existe com o movimento ligado; sem ele fica a frase de baixo. */}
            <span className={styles.phrase} data-phrase="many">
              <b data-compare-count="">10</b>
              <span>{units.many}</span>
            </span>
            <span className={styles.phrase} data-phrase="one">
              <b>1</b>
              <span>{units.one}</span>
            </span>
            <span className={styles.resting}>{count}</span>
          </p>

          {/* O fim da cena: o logotipo inteiro, que nasce mostrando só a marca e abre para o nome. */}
          <Logo variant="logotipo" className={styles.lockup} data-compare-lockup="" />
        </div>
      </div>
    </section>
  );
}
