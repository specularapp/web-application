import { company, companyLines } from "@/lib/company";
import { Logo } from "../logo";
import styles from "./site-home.module.css";

const links = [
  { href: "/privacidade", label: "Privacidade" },
  { href: "/termos", label: "Termos de uso" },
  { href: "/exclusao-de-dados", label: "Exclusão de dados" },
  { href: company.app, label: "Entrar" },
];

/**
 * A página de entrada do site público: a logo no centro e, no pé, quem é a empresa (razão social, CNPJ e cidade) com
 * os links legais, que a análise da Meta pede no site de apresentação (2026-12-09).
 */
export function SiteHome() {
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <h1 className={styles.title}>
          <Logo variant="logotipo" height={40} />
        </h1>
        <p className={styles.tagline}>{company.description}</p>
      </main>
      <footer className={styles.footer}>
        <nav className={styles.links} aria-label="Links do site">
          {links.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>
        <p>{companyLines().join(" · ")}</p>
        <p>
          <a href={`mailto:${company.support}`}>{company.support}</a>
        </p>
      </footer>
    </div>
  );
}
