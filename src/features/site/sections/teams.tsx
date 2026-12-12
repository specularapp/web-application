import { Button } from "@/components/ui/button";
import { ArrowRightIcon } from "@/components/ui/icon";
import { TeamGlyph } from "../components/site-mocks";
import { siteLinks, type SiteCopy } from "../content";
import { TeamsMotion } from "./teams-motion";
import styles from "./teams.module.css";

/**
 * "Specular para equipes" (refeita em 2026-12-11, a pedido: "uma animação scrollando para a direita, fluida, com
 * cada informação com fundo colorido e passando para cada opção, bem minimalista"). O título, o texto e as ações
 * ao centro e, embaixo, um trilho de painéis: um por informação, cada um de uma cor, com o nome do assunto, o
 * título grande, a frase e o ícone.
 *
 * A marcação é do servidor e já está completa: sem movimento o trilho rola de lado com a rolagem nativa. O
 * `TeamsMotion` prende o trilho no topo da tela e faz a rolagem da página levar os painéis para o lado. O número
 * de cada painel, no canto de cima, é o que diz onde se está: as opções de baixo saíram a pedido. O texto vem do conteúdo do site (`getSiteCopy`), que é onde ele já morava.
 */
export function TeamsSection({ teams, ui }: { teams: SiteCopy["teams"]; ui: SiteCopy["ui"] }) {
  const total = String(teams.cards.length).padStart(2, "0");

  return (
    <section id="equipes" className={styles.root} aria-labelledby="site-equipes" data-teams="">
      <TeamsMotion />
      <div className={styles.head} data-reveal="">
        <h2 id="site-equipes" className={styles.title}>
          {teams.title[0]} {teams.title[1]}
        </h2>
        <p className={styles.subtitle}>{teams.subtitle}</p>
        <p className={styles.lead}>{teams.text}</p>
        <div className={styles.actions}>
          <Button href={siteLinks.contact} radius="full">
            {ui.talk}
          </Button>
          <a href="#precos" className={styles.link}>
            {ui.alliancePlan} <ArrowRightIcon aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className={styles.track} data-teams-track="">
        <div className={styles.stage} data-teams-stage="">
          {/* O trilho rola de lado dentro dele mesmo quando o movimento não está ligado; por isso recebe foco e nome. */}
          <div className={styles.rail} role="region" aria-labelledby="site-equipes" tabIndex={0} data-teams-rail="">
            <ul className={styles.row} data-teams-row="">
              {teams.cards.map((card, index) => (
                <li key={card.tag} className={styles.panel} data-teams-panel="">
                  <p className={styles.meta}>
                    <span>{card.tag}</span>
                    <span>
                      {String(index + 1).padStart(2, "0")} / {total}
                    </span>
                  </p>
                  <span className={styles.glyph} aria-hidden="true" data-teams-glyph="">
                    <TeamGlyph icon={card.icon} />
                  </span>
                  <div className={styles.copy} data-teams-copy="">
                    <h3>{card.title}</h3>
                    <p>{card.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
