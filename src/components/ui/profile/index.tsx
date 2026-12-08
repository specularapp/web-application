import type { Icon } from "../icon";
import { CameraIcon, CaretRightIcon } from "../icon";
import type { Route } from "next";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { rounded } from "@/lib/corners";
import { cx } from "@/lib/utils/cx";
import { Avatar, type AvatarProps } from "../avatar";
import { Button } from "../button";
import { IconButton } from "../icon-button";
import { Progress } from "../progress";
import { Spinner } from "../spinner";
import { StoredImage } from "../stored-image";
import { Text } from "../text";
import styles from "./profile.module.css";

export type ProfileStat = { label: string; value: string };

export type ProfileAction = {
  label: string;
  icon: Icon;
  href: string;
  /** O botão cheio; os outros saem em contorno. */
  primary?: boolean;
  /** Cor própria, como a do WhatsApp, pelos tokens da casa. */
  background?: string;
  foreground?: string;
  /** Abre em outra aba. */
  external?: boolean;
};

export type ProfileProps = {
  /** Nome do matiz da paleta do sistema que pinta a capa, o mesmo do rosto gerado (`avatarHue`). */
  hue: string;
  /** A foto larga da capa, por cima do matiz; sem ela fica só o matiz. */
  cover?: string | null;
  /** O que fica na quina de baixo da capa: trocar e tirar a capa, na página da própria pessoa. */
  coverAction?: ReactNode;
  avatar: Pick<AvatarProps, "name" | "src" | "seed">;
  /** Redonda para cliente (2026-10-25, a pedido); a pessoa da equipe segue com o canto de cartão. */
  photoShape?: Extract<AvatarProps["shape"], "circle" | "rounded">;
  /** O que fica na quina da foto: um botão pequeno ou um selo. */
  photoAction?: ReactNode;
  /**
   * Trocar a foto pela própria foto (2026-12-06, a pedido: "para mudar a foto de perfil, ele passa o mouse em cima e
   * aparece a opção de mudar"): um véu escuro com a câmera e "Alterar" cobre a foto no hover e no foco; no toque, o
   * toque na foto já abre. Enquanto envia, o véu fica à vista com o giro.
   */
  photoEdit?: { label: string; onClick: () => void; loading?: boolean };
  /**
   * O fio de borda em volta do anel da foto (2026-12-06, a pedido, na conta: "coloque um border nela para se mesclar
   * com o resto da página"): a foto fica com o mesmo fio dos blocos da tela.
   */
  photoBorder?: boolean;
  title: string;
  /**
   * O nome em gradiente de cores com um brilho que passa de tempos em tempos (2026-12-06, a pedido, na conta: "faça
   * ter um efeito de brilho com cores igual shine"), do azul claro ao tom do texto, como no print de referência.
   */
  titleEffect?: "shine";
  /** Etiquetas ao lado do nome. */
  badges?: ReactNode;
  /** O menu de opções, na outra ponta da linha do nome. */
  menu?: ReactNode;
  /** A linha apagada sob o nome, como o e-mail. */
  handle?: string;
  /** O que a pessoa faz, em uma linha. */
  subtitle?: string;
  /** `muted` desenha o que a pessoa faz menor e no tom secundário, como apoio do nome (a pedido, na conta). */
  subtitleTone?: "default" | "muted";
  /**
   * O que acompanha a identidade, logo abaixo do que a pessoa faz: a linha de cidade e contato e as etiquetas
   * (2026-12-06, a pedido, na conta: "reposicione melhor as informações do card principal"). Assim tudo que diz quem
   * é a pessoa fica junto, e os números fecham o cartão.
   */
  meta?: ReactNode;
  /** Os números da relação; sem nenhum, a fila não é desenhada. */
  stats?: ProfileStat[];
  /**
   * Os números numa fila só, cada um do tamanho do próprio conteúdo e separados por um fio, em vez da grade de quatro
   * colunas iguais, que numa página larga espalhava quatro números pela tela inteira. No celular voltam à grade.
   * `aside` põe o nome, o que a pessoa faz e o `meta` ao lado da foto e, quando o cartão é largo, leva os números
   * para a ponta direita (2026-12-06, a pedido: "aproveitar melhor o lado direito", "nome e cargo do lado da foto",
   * "o lado direito deixe apenas os KPIs").
   */
  statsLayout?: "grid" | "inline" | "aside";
  /**
   * `center` põe a foto no meio da capa, com o recorte em volta dela, e o nome e o que vem junto centrados embaixo
   * (2026-12-08, a pedido, para o topo da página pública do formulário: "nessa situação deixe alinhado ao centro").
   * Vale com `statsLayout="aside"`, que é quem tem o recorte, e sem números.
   */
  align?: "start" | "center";
  /** Os botões de contato: com texto no desktop; no celular só a ação principal mantém o texto e as
   *  outras ficam só com o ícone. */
  actions?: ProfileAction[];
  children?: ReactNode;
};

/* Linhas e chips no raio `md` e `sm` da casa, recortados no fallback porque não têm borda. */
const rowCorner = rounded("md", { clip: true });
const chipCorner = rounded("sm", { clip: true });

/* Links que saem da aplicação abrem em outra aba; o botão passa os atributos ao `a` quando tem `href`. */
const external = { target: "_blank", rel: "noreferrer" };

// O cartão de perfil da casa, para pessoa de fora ou de dentro: a capa no matiz da pessoa, a foto grande
// passando por cima da borda da capa, o nome com etiquetas e menu, a linha apagada e o que ela faz; os
// números da relação em linha; os botões de contato; e as seções que quem chama montar com as peças
// abaixo. Sem diretiva de cliente: é estático, e serve tanto ao servidor quanto a quem já é cliente.
export function Profile({ hue, cover, coverAction, avatar, photoShape = "rounded", photoAction, photoEdit, photoBorder = false, title, titleEffect, badges, menu, handle, subtitle, subtitleTone = "default", meta, stats = [], statsLayout = "grid", align = "start", actions, children }: ProfileProps) {
  const vars = { "--cover-hue": `var(--sys-${hue})` } as CSSProperties;
  const numbers = stats.length > 0 && (
    <dl className={styles.stats} data-layout={statsLayout}>
      {stats.map((stat) => (
        <div key={stat.label} className={styles.stat}>
          <Text as="dd" variant="title3" weight="semibold">
            {stat.value}
          </Text>
          <Text as="dt" variant="footnote" tone="secondary">
            {stat.label}
          </Text>
        </div>
      ))}
    </dl>
  );

  return (
    <div className={styles.profile} style={vars} data-stats={statsLayout} data-align={align === "center" ? "center" : undefined}>
      <div className={styles.cover} data-collapse="cover" aria-hidden={coverAction ? undefined : "true"}>
        {cover && <StoredImage src={cover} alt="" fill sizes="(max-width: 64rem) 100vw, 56rem" className={styles.coverImage} />}
        {coverAction && <span className={styles.coverAction}>{coverAction}</span>}
      </div>

      <div className={styles.top}>
        <header className={styles.head}>
          <span className={styles.photo} data-collapse="photo" data-shape={photoShape} data-border={photoBorder || undefined}>
            <Avatar {...avatar} size="lg" shape={photoShape} className={styles.photoFace} />
          {photoEdit && (
            <button type="button" className={styles.photoEdit} data-shape={photoShape} data-loading={photoEdit.loading || undefined} aria-label={photoEdit.label} disabled={photoEdit.loading} onClick={photoEdit.onClick}>
              {photoEdit.loading ? <Spinner size="sm" label="Enviando a foto" /> : <CameraIcon weight="fill" aria-hidden="true" />}
              <span aria-hidden="true">{photoEdit.loading ? "Enviando" : "Alterar"}</span>
            </button>
          )}
            {photoAction && <span className={styles.photoAction}>{photoAction}</span>}
          </span>
          <div className={styles.heading}>
            <div className={styles.identity}>
              <div className={styles.naming}>
                <Text as="h2" variant="title2" weight="semibold" truncate data-collapse="title" className={cx(styles.titleText, titleEffect === "shine" && styles.shine)}>
                  {title}
                </Text>
                {badges && <span className={cx(styles.badges, styles.fade)}>{badges}</span>}
              </div>
              {menu}
            </div>
            {handle && (
              <Text variant="footnote" tone="secondary" truncate>
                {handle}
              </Text>
            )}
            {subtitle &&
              (subtitleTone === "muted" ? (
                <Text variant="footnote" tone="secondary" truncate className={styles.fade}>
                  {subtitle}
                </Text>
              ) : (
                <Text variant="subheadline" weight="medium" truncate>
                  {subtitle}
                </Text>
              ))}
            {meta && <div className={cx(styles.meta, styles.fade)}>{meta}</div>}
          </div>
        </header>

        {numbers}
      </div>

      {actions && actions.length > 0 && (
        <div className={styles.actions}>
          {actions.map(({ label, icon: Glyph, href, primary, background, foreground, external: opensTab }) => {
            const shared = {
              href,
              variant: primary ? ("primary" as const) : ("outline" as const),
              background,
              foreground,
              ...(opensTab && external),
            };
            return (
              <span key={label} className={styles.action} data-primary={primary || undefined}>
                <Button {...shared} size="md" radius="md" iconStart={<Glyph weight="bold" />} fullWidth className={styles.wide}>
                  {label}
                </Button>
                <IconButton {...shared} label={label} size="md" radius="md" className={styles.narrow}>
                  <Glyph weight="bold" />
                </IconButton>
              </span>
            );
          })}
        </div>
      )}

      {children && <div className={cx(styles.body, styles.fade)}>{children}</div>}
    </div>
  );
}

/** Quantas linhas uma lista de perfil mostra (2026-10-25, a pedido): as mais recentes, e o resto na tela do domínio. */
export const PROFILE_RECENT = 3;

export function ProfileSection({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <Text as="h3" variant="callout" weight="semibold">
          {title}
        </Text>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Um fio que separa uma seção do resto. */
export function ProfileRule() {
  return <hr className={styles.rule} />;
}

/**
 * Os fatos de uma ficha. Em coluna por padrão, um por linha, que é o certo para as seis ou oito linhas de um
 * perfil; **em grade** quando são muitos (2026-09-15, a pedido, para a ficha da oportunidade, que tem dezoito
 * campos só na primeira seção): empilhados, eles viravam uma tira de mil pixels de altura e ninguém conseguia
 * varrer a ficha com o olho. Em grade, o rótulo sobe para cima do valor, que é a mesma forma que eles já têm
 * no celular, e as colunas se ajustam à largura de quem chama.
 */
export function ProfileFacts({ children, columns = false }: { children: ReactNode; columns?: boolean }) {
  return (
    <dl className={styles.facts} data-columns={columns || undefined}>
      {children}
    </dl>
  );
}

/* Um fato: rótulo com ícone à esquerda e valor à direita; no celular, em célula com o rótulo em cima. */
export function ProfileFact({ icon: Glyph, label, children }: { icon: Icon; label: string; children: ReactNode }) {
  return (
    <div className={styles.fact}>
      <Text as="dt" variant="subheadline" tone="secondary" className={styles.factLabel}>
        <Glyph aria-hidden="true" />
        {label}
      </Text>
      <dd className={styles.factValue}>{children}</dd>
    </div>
  );
}

export function ProfileTags({ children }: { children: ReactNode }) {
  return <div className={styles.tags}>{children}</div>;
}

export function ProfileList({ children }: { children: ReactNode }) {
  return <ul className={styles.list}>{children}</ul>;
}

export type ProfileRowProps = {
  href: Route;
  icon: Icon;
  /**
   * O desenho da linha no lugar do glifo: a marca de um projeto, a logo de uma empresa. Mesma ideia do
   * `media` do leque de opções (2026-09-16): o glifo diz **o que** a linha é, e a marca diz **qual** ela é,
   * e numa lista de cinco projetos o glifo igual em todos não ajuda ninguém a achar o certo.
   */
  media?: ReactNode;
  title: string;
  /** A segunda linha: uma legenda ou a barra de progresso. */
  caption?: ReactNode;
  /** O que fica na ponta: valor, etiqueta. */
  end?: ReactNode;
};

/* Uma linha que leva à tela de algo: ícone num chip, título e legenda, o que for na ponta e o chevron.
   Em grade, para a ponta cair para baixo do título no celular sem mexer o chevron do lugar. */
export function ProfileRow({ href, icon: Glyph, media, title, caption, end }: ProfileRowProps) {
  return (
    <li>
      <Link href={href} className={styles.row} {...rowCorner}>
        {media ?? (
          <span className={styles.rowIcon} aria-hidden="true" {...chipCorner}>
            <Glyph weight="duotone" />
          </span>
        )}
        <span className={styles.rowCopy}>
          <Text as="span" variant="subheadline" weight="medium" truncate>
            {title}
          </Text>
          {typeof caption === "string" ? (
            <Text as="span" variant="footnote" tone="secondary" truncate>
              {caption}
            </Text>
          ) : (
            caption
          )}
        </span>
        {end && <span className={styles.rowEnd}>{end}</span>}
        <CaretRightIcon className={styles.chevron} weight="bold" aria-hidden="true" />
      </Link>
    </li>
  );
}

/* A barra de progresso curta com a porcentagem ao lado, para a legenda de uma linha. */
export function ProfileProgress({ value, done = false }: { value: number; done?: boolean }) {
  return (
    <span className={styles.progressLine}>
      <Progress value={value} size="xs" segments={20} tone={done ? "success" : "accent"} className={styles.progress} />
      <Text as="span" variant="footnote" tone="secondary">
        {value}%
      </Text>
    </span>
  );
}

/** A atividade recente de uma ficha, uma linha por feito. */
export function ProfileEvents({ children }: { children: ReactNode }) {
  return <ol className={styles.events}>{children}</ol>;
}

export type ProfileEventProps = {
  avatar: Pick<AvatarProps, "name" | "src" | "seed">;
  /** Quem fez, como a linha nomeia: o primeiro nome. */
  actor: string;
  /** O que fez, sem o nome: "entregou o site da Bravo". */
  action: string;
  /** Quando, já escrito para gente ler. */
  stamp: string;
};

/* O rosto de quem fez, o que fez em uma linha e quando, embaixo. */
export function ProfileEvent({ avatar, actor, action, stamp }: ProfileEventProps) {
  return (
    <li className={styles.event}>
      <Avatar {...avatar} size="xs" />
      <span className={styles.eventCopy}>
        <Text as="span" variant="subheadline">
          <Text as="span" variant="subheadline" weight="medium">
            {actor}
          </Text>{" "}
          {action}
        </Text>
        <Text as="span" variant="footnote" tone="secondary">
          {stamp}
        </Text>
      </span>
    </li>
  );
}
