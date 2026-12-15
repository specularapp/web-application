import { Skeleton } from "@/components/ui/skeleton";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { STRIP_DAYS } from "../summary";
import styles from "./calendar.module.css";

/* As alturas dos cartões da linha do tempo, sempre as mesmas, para o esqueleto não mudar a cada visita. */
const ROWS = ["4.5rem", "3rem", "6.5rem", "3rem", "4.5rem"];
const FIELDS = 6;

/** O esqueleto da agenda, na forma dela: a barra, a faixa de dias, a linha do tempo com o trilho e a ficha ao lado. */
export function CalendarSkeleton() {
  return (
    <div className={styles.skeleton}>
      <div className={styles.board}>
        <VisuallyHidden role="status" aria-live="polite">
          Carregando a agenda
        </VisuallyHidden>
        <div className={styles.bar}>
          <Skeleton width="100%" height="2.5rem" />
        </div>
        <div className={styles.layout}>
          <div className={styles.agenda}>
            <div className={styles.strip}>
              <div className={styles.stripHead}>
                <Skeleton width="10rem" height="1.25rem" />
                <Skeleton width="8rem" height="2rem" />
              </div>
              <div className={styles.skeletonDays}>
                {Array.from({ length: STRIP_DAYS }, (_, index) => (
                  <Skeleton key={index} width="100%" height="4rem" />
                ))}
              </div>
            </div>
            <div className={styles.skeletonRows}>
              {ROWS.map((height, index) => (
                <div key={index} className={styles.skeletonRow}>
                  <Skeleton width="2rem" height="1.25rem" />
                  <Skeleton width="100%" height={height} />
                  <Skeleton width="100%" height={height} />
                </div>
              ))}
            </div>
          </div>
          <div className={styles.panelSide}>
            <div className={styles.skeletonPanel}>
              <Skeleton width="60%" height="1.25rem" />
              {Array.from({ length: FIELDS }, (_, index) => (
                <Skeleton key={index} width="100%" height="2.75rem" />
              ))}
              <Skeleton width="100%" height="6rem" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
