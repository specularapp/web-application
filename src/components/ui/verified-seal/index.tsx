import { cx } from "@/lib/utils/cx";
import { VERIFIED_CHECK, VERIFIED_ROSETTE } from "./paths";
import styles from "./verified-seal.module.css";

/**
 * O selo de verificado da casa (2026-12-06, na conta; peça própria desde 2026-12-07, para o nome da equipe na folha
 * do orçamento): a roseta de doze ondas no azul de verificado (`--color-verified`) com o visto branco grosso, de
 * pontas retas. O tamanho vem de quem usa, pela classe ou pelo tamanho do texto em volta (1em).
 */
export function VerifiedSeal({ className, label }: { className?: string; label?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cx(styles.seal, className)} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : "true"}>
      <path d={VERIFIED_ROSETTE} />
      <path d={VERIFIED_CHECK} fill="none" strokeWidth="2.2" strokeLinecap="butt" strokeLinejoin="miter" />
    </svg>
  );
}
