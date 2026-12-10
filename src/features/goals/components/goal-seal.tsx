import Image from "next/image";
import type { CSSProperties } from "react";
import { cx } from "@/lib/utils/cx";
import styles from "./goal-seal.module.css";

export type GoalSealProps = {
  /** De 0 a 1: quanto do mês já foi cumprido. */
  progress: number;
  className?: string;
};

const SRC = "/bg/sticker-gamification.png";

// O selo holográfico da casa como recompensa da meta (2026-12-10): começa apagado, como o espaço de uma
// figurinha que ainda falta no álbum, e a cor sobe de baixo para cima conforme o mês avança. Batida a meta, ele
// aparece inteiro, com um brilho que corre uma vez pela folha. Só CSS: o servidor desenha no ponto certo e a
// subida anima na chegada.
export function GoalSeal({ progress, className }: GoalSealProps) {
  const ratio = Math.min(1, Math.max(0, progress));
  const complete = ratio >= 1;

  return (
    <div className={cx(styles.seal, className)} data-complete={complete || undefined} style={{ "--progress": ratio } as CSSProperties}>
      <Image src={SRC} alt="" width={415} height={414} sizes="112px" className={styles.ghost} priority />
      <Image src={SRC} alt="" width={415} height={414} sizes="112px" className={styles.fill} priority />
      {complete && <span className={styles.shine} aria-hidden="true" />}
    </div>
  );
}
