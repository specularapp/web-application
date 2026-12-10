import type { ReactNode } from "react";
import { company, companyLines } from "@/lib/company";
import { Logo } from "../logo";
import styles from "./legal-page.module.css";

export const legalLinks = [
  { href: "/privacidade", label: "Privacidade" },
  { href: "/termos", label: "Termos de uso" },
  { href: "/exclusao-de-dados", label: "Exclusão de dados" },
] as const;

type LegalPageProps = {
  eyebrow: string;
  title: string;
  /** Data por extenso da última revisão. */
  updated?: string;
  current?: (typeof legalLinks)[number]["href"];
  children: ReactNode;
};

/**
 * A casca das páginas públicas do site (privacidade, termos, exclusão de dados): a logo, os atalhos entre elas, o
 * texto numa coluna de leitura e o rodapé com os dados da empresa. Abre sem login nos dois endereços.
 */
export function LegalPage({ eyebrow, title, updated, current, children }: LegalPageProps) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <a href="/" className={styles.home} aria-label={`${company.name}, página inicial`}>
          <Logo variant="logotipo" height={26} label={company.name} />
        </a>
        <nav className={styles.nav} aria-label="Páginas legais">
          {legalLinks.map((link) => (
            <a key={link.href} href={link.href} aria-current={current === link.href ? "page" : undefined}>
              {link.label}
            </a>
          ))}
        </nav>
      </header>
      <main className={styles.main}>
        <p className={styles.eyebrow}>{eyebrow}</p>
        <h1 className={styles.title}>{title}</h1>
        {updated && <p className={styles.updated}>Atualizada em {updated}</p>}
        <div className={styles.body}>{children}</div>
      </main>
      <footer className={styles.footer}>
        <div className={styles.footerLinks}>
          <a href={company.site}>specular.com.br</a>
          <a href={company.app}>Entrar no sistema</a>
          <a href={`mailto:${company.support}`}>{company.support}</a>
        </div>
        {companyLines().map((line) => (
          <p key={line}>{line}</p>
        ))}
        <p>© {new Date().getFullYear()} {company.name}. Todos os direitos reservados.</p>
      </footer>
    </div>
  );
}

/** Tabela que rola dentro dela no celular, sem empurrar a página. */
export function LegalTable({ children }: { children: ReactNode }) {
  return <div className={styles.tableWrap}>{children}</div>;
}
