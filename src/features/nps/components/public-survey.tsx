"use client";

import { ChatCircleTextIcon } from "@/components/ui/icon";
import { useState } from "react";
import { TeamBrand } from "@/components/layout/team-brand";
import { EmptyState } from "@/components/ui/empty-state";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { callAction } from "@/lib/action";
import { submitSurveyResponseAction } from "../actions";
import type { PublicSurvey } from "../service";
import { SurveyPage, type SurveyPreviewScreen } from "./survey-preview";
import styles from "./public-survey.module.css";

const closedCopy = {
  answered: { title: "Pesquisa respondida", description: "Este link aceita uma resposta só, e ela já chegou à equipe. Obrigado!" },
  cancelled: { title: "Pesquisa cancelada", description: "A equipe cancelou este envio. Se quiser falar com ela, responda o e-mail ou a mensagem que trouxe o link." },
  inactive: { title: "Pesquisa fora do ar", description: "Esta pesquisa não está recebendo respostas agora." },
};

/**
 * A pesquisa que o cliente abre pelo link (2026-12-09): a mesma página do construtor, agora gravando. O link pessoal já
 * sabe quem responde e aceita uma resposta; o link aberto pergunta o nome e o e-mail, sem obrigar.
 */
export function PublicSurveyView({ token, data }: { token: string; data: PublicSurvey }) {
  const [screen, setScreen] = useState<SurveyPreviewScreen>("form");
  const organization = { name: data.organization.name, logoUrl: data.organization.logoUrl, bannerUrl: data.organization.bannerUrl, website: data.organization.website };

  return (
    <main className={styles.page}>
      <VisuallyHidden as="h1">{data.survey.name}</VisuallyHidden>
      {data.closed ? (
        <div className={styles.closed}>
          <TeamBrand organization={organization} />
          <EmptyState icon={ChatCircleTextIcon} title={closedCopy[data.closed].title} description={closedCopy[data.closed].description} />
        </div>
      ) : (
        <SurveyPage
          survey={data.survey}
          screen={screen}
          onScreen={setScreen}
          organization={organization}
          live={{
            values: { name: data.contact?.name ?? null, project: data.contact?.project || null },
            askIdentity: data.openLink,
            onSubmit: async (answers, identity) => {
              const result = await callAction(submitSurveyResponseAction(token, { answers, name: identity.name, email: identity.email }));
              return result.ok ? undefined : result.error;
            },
          }}
        />
      )}
    </main>
  );
}
