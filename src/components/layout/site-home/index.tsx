import { Logo } from "../logo";
import styles from "./site-home.module.css";

/** A página de entrada do site público: por enquanto, só a logo no centro da tela. */
export function SiteHome() {
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>
        <Logo variant="logotipo" height={40} />
      </h1>
    </main>
  );
}
