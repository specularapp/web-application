import type { ReactNode } from "react";
import { Logo } from "@/components/layout/logo";
import type { SiteLocale } from "../locales";
import { aboutCopy } from "./about.copy";
import { AboutMotion } from "./about-motion";
import styles from "./about.module.css";

/**
 * O trecho claro da página (2026-12-11, a pedido: "muda com uma animação do GSAP para a cor branca ... depois volta
 * pro preto", e depois "o que a Specular faz precisa ficar no tema branco também"). Envolve a seção "Sobre a
 * Specular" e a "O que o Specular faz": é uma ilha de tema claro (`data-scheme="light"`), e a paleta do site é
 * recalculada aqui dentro com as cores claras, então os cartões e as telas de dentro também ficam claros.
 *
 * A passagem é a da referência que o dono do produto indicou (a página do CSS Pack do Heitor Ferreira, a pedido:
 * "copiar literalmente a animação ... e também o mesmo efeito para saída"): antes e depois do corpo branco há um
 * portal (`data-gate`), um vão de 60% da tela com uma cúpula encostada no pé (`data-dome`), o miolo na cor do que
 * vem depois e a borda num brilho de uma cor só. O `AboutMotion` estica a cúpula na vertical com a rolagem. O
 * desenho da cúpula é nosso, em CSS; lá ela é uma imagem.
 */
export function LightZone({ children }: { children: ReactNode }) {
  return (
    <div className={styles.zone} data-scheme="light" data-light-zone="">
      <div className={styles.gate} aria-hidden="true" data-gate="in">
        <span className={styles.dome} data-dome="" />
      </div>
      <div className={styles.body} data-zone-body="">
        {children}
      </div>
      <div className={styles.gate} aria-hidden="true" data-gate="out">
        <span className={styles.dome} data-dome="" />
      </div>
      <AboutMotion />
    </div>
  );
}

/**
 * "Sobre a Specular": a etiqueta (que é o título da seção), a logo de ponta a ponta, a descrição de para quem a
 * Specular é feita e os quatro verbos do que ela faz. Mora dentro da `LightZone`, que dá o branco. O `AboutMotion`
 * faz a logo e as peças saírem do desfoque e, com mouse, a bola de cor revelar o arco-íris por trás da logo.
 */
export function AboutSection({ locale }: { locale: SiteLocale }) {
  const copy = aboutCopy[locale];

  return (
    <section id="sobre" className={styles.about} aria-labelledby="site-sobre" data-about="">
      <div className={styles.inner}>
        <h2 id="site-sobre" className={styles.label} data-about-piece="label">
          <i />
          {copy.label}
        </h2>
        <Logo variant="logotipo" className={styles.mark} data-about-mark="" />
        <p className={styles.text} data-about-piece="text">
          {copy.text}
        </p>
        <ol className={styles.pillars}>
          {copy.pillars.map((pillar, index) => (
            <li key={pillar.title} data-about-piece="pillar">
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{pillar.title}</strong>
              <p>{pillar.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
