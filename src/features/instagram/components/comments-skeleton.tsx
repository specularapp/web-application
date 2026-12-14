import { Skeleton } from "@/components/ui/skeleton";
import styles from "./comments.module.css";

/* O esqueleto da tela de comentários, na forma dela: a coluna das publicações, com o ícone e as duas linhas de cada
   uma, e a coluna dos comentários, com o cabeçalho e os comentários com os dois botões. */
export function CommentsSkeleton() {
  return (
    <div className={styles.screen} aria-busy="true" aria-label="Carregando os comentários do Instagram">
      <div className={styles.skeletonTop}>
        <Skeleton width="14rem" height="1.5rem" />
      </div>
      <div className={styles.board}>
        <div className={styles.side}>
          <div className={styles.sideHead}>
            <Skeleton width="6rem" />
            <Skeleton shape="rect" width="5.5rem" height="2rem" />
          </div>
          <ul className={styles.mediaList}>
            {Array.from({ length: 7 }, (_, index) => (
              <li key={index} className={styles.media}>
                <Skeleton shape="rect" width="2.25rem" height="2.25rem" />
                <span className={styles.mediaCopy}>
                  <Skeleton width="80%" />
                  <Skeleton width="55%" />
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.thread}>
          <div className={styles.threadHead}>
            <div className={styles.threadTitle}>
              <Skeleton width="18rem" height="1.25rem" />
              <Skeleton width="26rem" />
            </div>
          </div>
          <ul className={styles.comments}>
            {Array.from({ length: 4 }, (_, index) => (
              <li key={index} className={styles.comment}>
                <Skeleton width="9rem" />
                <Skeleton width="70%" />
                <div className={styles.commentActions}>
                  <Skeleton shape="rect" width="6.5rem" height="2rem" />
                  <Skeleton shape="rect" width="9rem" height="2rem" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
