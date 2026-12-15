import { Skeleton } from "@/components/ui/skeleton";
import styles from "./comments.module.css";

/* O esqueleto da tela de comentários, na forma dela: o cabeçalho da conta, com a foto grande, o nome, os números e a bio, e a
   grade de quatro colunas do feed. */
export function CommentsSkeleton() {
  return (
    <div className={styles.screen} aria-busy="true" aria-label="Carregando os comentários do Instagram">
      <div className={styles.skeletonTop}>
        <Skeleton width="14rem" height="1.5rem" />
      </div>
      <div className={styles.feed}>
        <div className={styles.profile}>
          <Skeleton shape="circle" width="8rem" height="8rem" />
          <div className={styles.profileText}>
            <Skeleton width="12rem" height="1.5rem" />
            <Skeleton width="10rem" />
            <Skeleton width="20rem" />
            <Skeleton width="16rem" />
          </div>
        </div>
        <ul className={styles.grid}>
          {Array.from({ length: 8 }, (_, index) => (
            <li key={index}>
              <Skeleton shape="rect" width="100%" height="auto" className={styles.tile} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
