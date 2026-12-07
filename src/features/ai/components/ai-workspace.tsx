"use client";

import { CaretRightIcon, NotePencilIcon } from "@/components/ui/icon";
import { useEffect, useRef, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { Text } from "@/components/ui/text";
import { Tooltip } from "@/components/ui/tooltip";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { useMediaQuery } from "@/hooks/use-media-query";
import { AiComposer } from "./ai-composer";
import { AiHistory } from "./ai-history";
import { AiMark } from "./ai-mark";
import { useAiPanel } from "./ai-panel-context";
import { AiThread } from "./ai-thread";
import styles from "./ai-workspace.module.css";

/* Abaixo disto o histórico sai do fluxo e vira gaveta: com o menu de 16rem e a coluna de 16.5, sobraria pouco
   para a conversa. */
const RAIL_QUERY = "(max-width: 63.9375rem)";

/**
 * O SpeculAI em tela cheia. À esquerda o histórico, numa coluna que recolhe (ou numa gaveta em tela estreita);
 * à direita a conversa, em duas telas no mesmo componente: a de abertura, com a marca viva, a saudação, o
 * compositor e os começos de conversa no meio, e a da conversa, com as mensagens rolando e o compositor preso
 * no pé. O compositor é o mesmo elemento nas duas, para o foco e o que já foi escrito sobreviverem à primeira
 * pergunta. Atrás da conversa, o brilho nas quinas nas cores da marca.
 *
 * É a mesma conversa da coluna lateral, no mesmo provedor da concha.
 */
export function AiWorkspace() {
  const panel = useAiPanel();
  const compact = useMediaQuery(RAIL_QUERY);
  /* A coluna do histórico começa recolhida (2026-12-06, a pedido): a conversa toma a tela, e a seta a abre. */
  const [railOpen, setRailOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  /* As fixadas valem nesta sessão: o banco ainda não guarda a marca, e a casa não guarda conteúdo no navegador. */
  const [pinned, setPinned] = useState<readonly string[]>([]);
  const field = useRef<HTMLTextAreaElement>(null);
  const close = panel?.close;
  const loadHistory = panel?.loadHistory;

  useEffect(() => {
    loadHistory?.();
  }, [loadHistory]);

  /* Entrar aqui fecha a coluna lateral: são o mesmo assistente, e os dois abertos seriam a mesma coisa duas
     vezes na tela. */
  useEffect(() => {
    close?.();
  }, [close]);

  if (!panel) return null;

  const data = panel.data;
  const messages = panel.messages;
  const empty = messages.length === 0;
  const current = panel.conversations.find((conversation) => conversation.id === panel.currentId);
  const showRail = !compact && railOpen;

  const togglePin = (id: string) =>
    setPinned((list) => (list.includes(id) ? list.filter((entry) => entry !== id) : [id, ...list]));

  const showHistory = () => (compact ? setDrawer(true) : setRailOpen(true));

  const startNew = () => {
    panel.reset();
    field.current?.focus();
  };

  return (
    <div className={styles.workspace} data-history={showRail ? "open" : "closed"}>
      {!compact && (
        <div className={styles.rail} inert={!railOpen || undefined}>
          <aside className={styles.railInner} aria-label="Histórico de conversas">
            <AiHistory
              hideLabel="Recolher o histórico"
              onHide={() => setRailOpen(false)}
              onPick={() => field.current?.focus()}
              pinned={pinned}
              onTogglePin={togglePin}
            />
          </aside>
        </div>
      )}

      <div className={styles.main} data-view={empty ? "empty" : "chat"}>
                <div className={styles.top}>
          {!showRail && (
            <span className={styles.topTools}>
              <Tooltip content="Mostrar o histórico" align="start">
                <IconButton label="Mostrar o histórico" variant="ghost" size="sm" radius="md" onClick={showHistory}>
                  <CaretRightIcon />
                </IconButton>
              </Tooltip>
              <Tooltip content="Nova conversa">
                <IconButton label="Nova conversa" variant="ghost" size="sm" radius="md" disabled={empty} onClick={startNew}>
                  <NotePencilIcon />
                </IconButton>
              </Tooltip>
            </span>
          )}
          {!empty && (
            <Text as="p" variant="footnote" weight="medium" tone="secondary" truncate className={styles.topTitle}>
              {current?.title ?? "Conversa nova"}
            </Text>
          )}
        </div>

        <div className={styles.scroller} data-ai-scroller="">
          <div className={styles.stage}>
            {empty ? (
              <div className={styles.hero}>
                {/* A marca em preto e branco e o nome, no lugar da saudação (2026-12-06, a pedido). */}
                <span className={styles.heroMark} aria-hidden="true">
                  <AiMark size={40} motion="still" tone="ink" />
                </span>
                <Text as="h1" variant="largeTitle" weight="regular" className={styles.greeting}>
                  SpeculAI
                </Text>
              </div>
            ) : (
              <>
                <VisuallyHidden as="h1">{current?.title ?? "Conversa com o SpeculAI"}</VisuallyHidden>
                <AiThread messages={messages} onRetry={(question) => panel.ask(question)} />
              </>
            )}
          </div>

          <div className={styles.dock}>
            <AiComposer
              value={panel.draft}
              onChange={panel.setDraft}
              onSend={(question, carried) => panel.ask(question, carried)}
              onStop={panel.stop}
              answering={panel.answering}
              sheet={false}
              layout="page"
              onClose={panel.close}
              scope={{ chosen: panel.scope, onChange: panel.setScope }}
              usage={data?.usage}
              fieldRef={field}
            />

          </div>
        </div>
      </div>

      {compact && (
        <Dialog open={drawer} onClose={() => setDrawer(false)} label="Histórico de conversas" size="sm" placement="end" surface="page">
          <div className={styles.drawer}>
            <AiHistory
              hideLabel="Fechar o histórico"
              onHide={() => setDrawer(false)}
              onPick={() => setDrawer(false)}
              pinned={pinned}
              onTogglePin={togglePin}
            />
          </div>
        </Dialog>
      )}
    </div>
  );
}
