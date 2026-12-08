import type { CSSProperties, ReactNode, Ref } from "react";
import { LockKeyIcon } from "@/components/ui/icon";
import { TeamBrand, type TeamBrandOrganization } from "../team-brand";
import styles from "./public-shell.module.css";

export type PublicShellProps = {
  organization: TeamBrandOrganization;
  /** O que vai colado no topo, acima da identidade: a barra de progresso de quem tem etapas. */
  top?: ReactNode;
  /** A frase do rodapé, ao lado do cadeado. */
  note: string;
  /** O que vai no canto do rodapé: as setas de página. */
  footer?: ReactNode;
  /** Dentro da moldura do aparelho, numa prévia: a página ocupa a tela dele e não é o `main` de ninguém. */
  embedded?: boolean;
  contentRef?: Ref<HTMLDivElement>;
  style?: CSSProperties;
  children: ReactNode;
};

/**
 * A moldura das páginas que o cliente abre por um link (formulário, avaliação): a identidade da equipe no topo
 * (banner de ponta a ponta e logo ao centro), o miolo numa coluna de 40rem e o rodapé, depois de um fio. A página é
 * o próprio contêiner das regras de tela estreita, então se ajusta igual no navegador e dentro da moldura de
 * celular de uma prévia.
 */
export function PublicShell({ organization, top, note, footer, embedded = false, contentRef, style, children }: PublicShellProps) {
  const Root = embedded ? "div" : "main";
  return (
    <Root className={styles.page} data-embedded={embedded || undefined} style={style}>
      {top}
      <TeamBrand organization={organization} />
      <section className={styles.stage}>
        <div ref={contentRef} className={styles.content} tabIndex={-1}>
          {children}
        </div>
      </section>
      <footer className={styles.footer}>
        <span>
          <LockKeyIcon aria-hidden="true" />
          {note}
        </span>
        {footer}
      </footer>
    </Root>
  );
}
