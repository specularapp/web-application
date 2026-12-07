"use client";

import { PlusIcon, TrashIcon } from "@/components/ui/icon";
import { BaseEdge, EdgeLabelRenderer, getBezierPath, getSmoothStepPath, type Edge, type EdgeProps } from "@xyflow/react";
import { memo, useState } from "react";
import { cx } from "@/lib/utils/cx";
import { useEditorActions } from "./editor-context";
import styles from "./automation-editor.module.css";

/** O estado da ligação enquanto a execução passa pelo quadro. */
export type EdgeRunState = "active" | "done" | "failed" | "idle";

export type CanvasEdgeType = Edge<{ run?: EdgeRunState }, "flow">;

const runClasses: Record<EdgeRunState, string> = { active: styles.edgeActive, done: styles.edgeDone, failed: styles.edgeFailed, idle: styles.edgeIdle };

// A ligação no desenho do n8n: a curva de 2px no cinza claro do quadro e, ao passar o mouse, os botões soltos no meio
// com o "+" (põe um passo no meio da ligação) e a lixeira (tira a ligação). A faixa de toque é larga, de 40px, para
// achar a curva sem mira. Durante o teste ela corre no acento; depois fica verde, com o "1 item" em cima do meio da
// curva, quando o passo deu certo, e vermelha quando falhou (medido no n8n em 2026-12-06). No modo Execuções não há
// botões.
function CanvasEdgeView({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected }: EdgeProps<CanvasEdgeType>) {
  const { insertOn, disconnect, readOnly } = useEditorActions();
  const [hovered, setHovered] = useState(false);
  /* A ligação que volta para trás (o passo de chegada está à esquerda da saída) não cabe numa curva: ela sai pela
     direita, contorna por baixo e entra pela esquerda, em degraus de canto redondo, como o n8n desenha. */
  const backward = targetX < sourceX + 24;
  const [path, labelX, labelY] = backward
    ? getSmoothStepPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, borderRadius: 14, offset: 28 })
    : getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, curvature: 0.35 });
  const run = data?.run;
  const shown = !readOnly && (hovered || selected);

  return (
    <>
      <BaseEdge id={id} path={path} className={cx(styles.edgePath, run && runClasses[run], shown && styles.edgeHovered)} interactionWidth={0} />
      <path d={path} className={styles.edgeHit} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} />
      <EdgeLabelRenderer>
        {run === "done" && !shown && (
          <span className={styles.edgeCount} style={{ transform: `translate(-50%, -100%) translate(${labelX}px, ${labelY - 6}px)` }}>
            1 item
          </span>
        )}
        {!readOnly && (
        <div
          className={cx(styles.edgeToolbar, "nodrag nopan")}
          data-shown={shown || undefined}
          style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
        >
          <button type="button" className={styles.toolButton} aria-label="Pôr um passo no meio desta ligação" onClick={() => insertOn(id)}>
            <PlusIcon weight="bold" />
          </button>
          <button type="button" className={styles.toolButton} aria-label="Tirar esta ligação" onClick={() => disconnect(id)}>
            <TrashIcon />
          </button>
        </div>
        )}
      </EdgeLabelRenderer>
    </>
  );
}

export const CanvasEdge = memo(CanvasEdgeView);
