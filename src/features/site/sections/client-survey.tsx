"use client";

import { useEffect, useRef, useState } from "react";
import { SurveyPage, type SurveyPreviewScreen } from "@/features/nps/components/survey-preview";
import type { Survey } from "@/features/nps/types";

export type ClientSurveyProps = {
  survey: Survey;
  organization: { name: string; logoUrl: string | null; bannerUrl: string | null; website: string | null };
  contact: { name: string; project: string };
};

/* O envio de mentira: a pesquisa do site não grava nada, só passa para o agradecimento. */
const sent = async () => undefined;

/**
 * A pesquisa de satisfação da seção "O que o seu cliente vê": a página real da pesquisa (`SurveyPage`, a mesma do
 * link público e do construtor), com a marca da equipe de exemplo. Ela guarda a nota e a tela dentro dela, então
 * o movimento da seção não troca peças: ele escolhe a nota e aperta o enviar de verdade, e a página responde como
 * responde ao cliente. Para recomeçar, o movimento dispara `client:reset` neste elemento e a página nasce de novo.
 */
export function ClientSurvey({ survey, organization, contact }: ClientSurveyProps) {
  const root = useRef<HTMLDivElement>(null);
  const [round, setRound] = useState(0);
  const [screen, setScreen] = useState<SurveyPreviewScreen>("form");

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const reset = () => {
      setScreen("form");
      setRound((current) => current + 1);
    };
    element.addEventListener("client:reset", reset);
    return () => element.removeEventListener("client:reset", reset);
  }, []);

  return (
    <div ref={root} data-client-survey="">
      <SurveyPage key={round} survey={survey} screen={screen} onScreen={setScreen} organization={organization} live={{ values: contact, askIdentity: false, onSubmit: sent }} />
    </div>
  );
}
