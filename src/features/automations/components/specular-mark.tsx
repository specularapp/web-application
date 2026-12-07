import { Logo } from "@/components/layout/logo";
import { cx } from "@/lib/utils/cx";
import styles from "./automation-editor.module.css";

/**
 * A marca pequena da Specular nos passos da casa (2026-12-06): o ícone da logo num selinho redondo, para dizer de onde
 * o passo vem sem tirar o glifo do que ele faz. Leva o nome para o leitor de tela e a dica no hover.
 */
/** `small` é o selinho do leque e da barra da janela, preso na quina do glifo. */
export function SpecularMark({ className, small = false }: { className?: string; small?: boolean }) {
  return (
    <span className={cx(styles.specularMark, className)} title="Da Specular">
      <Logo variant="icon" height={small ? 7 : 10} label="Da Specular" />
    </span>
  );
}
