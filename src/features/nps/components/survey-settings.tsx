"use client";

import type { CSSProperties } from "react";
import { BuilderSwitchRow } from "@/components/ui/builder";
import { CheckList } from "@/components/ui/check-list";
import { Checkbox } from "@/components/ui/checkbox";
import { CopyIcon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Text } from "@/components/ui/text";
import { serviceLabels, services } from "../labels";
import type { SurveyCheck } from "../survey-draft";
import type { Survey } from "../types";
import styles from "./survey-editor.module.css";

const accents = [
  { value: "var(--sys-blue)", label: "Azul" },
  { value: "var(--sys-green)", label: "Verde" },
  { value: "var(--sys-orange)", label: "Laranja" },
  { value: "var(--sys-purple)", label: "Roxo" },
  { value: "var(--sys-pink)", label: "Rosa" },
  { value: "var(--sys-teal)", label: "Turquesa" },
  { value: "var(--sys-indigo)", label: "Índigo" },
  { value: "var(--sys-gray)", label: "Grafite" },
];

const accentOptions = accents.map((accent) => ({ value: accent.value, label: accent.label, media: <span className={styles.dot} style={{ "--dot": accent.value } as CSSProperties} aria-hidden="true" /> }));

export type SurveySettingsProps = {
  survey: Survey;
  checks: SurveyCheck[];
  /** Só depois de tentar salvar ou ativar os campos obrigatórios mostram o erro. */
  attempted: boolean;
  onSurvey: (patch: Partial<Survey>, key?: string) => void;
  /** O endereço do link aberto, depois de salvo com ele ligado. */
  link?: string | null;
  onCopy?: (url: string) => void;
};

// A segunda etapa da pesquisa: o nome e a cor, de que tipos de projeto ela é, por onde chega no cliente e a
// conferência do que falta. Na coluna de 44rem dos formulários da casa, com o fio de ponta a ponta entre as partes.
export function SurveySettings({ survey, checks, attempted, onSurvey, link, onCopy }: SurveySettingsProps) {
  const pending = checks.filter((check) => !check.ok);
  const failed = (id: string) => attempted && checks.some((check) => check.id === id && !check.ok);

  return (
    <div className={styles.scroll}>
      <section className={styles.section} aria-labelledby="pesquisa-identidade">
        <Text as="h2" id="pesquisa-identidade" variant="headline" weight="semibold">
          Pesquisa
        </Text>
        <div className={styles.pair}>
          <Field label="Nome" required error={failed("name") ? "Use pelo menos 3 letras" : undefined} revealError={attempted}>
            <Input value={survey.name} maxLength={60} onChange={(event) => onSurvey({ name: event.target.value }, "name")} />
          </Field>
          <Field label="Cor de destaque">
            <Select label="Cor de destaque" value={survey.accent} options={accentOptions} onChange={(accent) => onSurvey({ accent })} />
          </Field>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="pesquisa-projetos">
        <div className={styles.sectionHead}>
          <Text as="h2" id="pesquisa-projetos" variant="headline" weight="semibold">
            Projetos
          </Text>
          <Text as="span" variant="footnote" tone={failed("services") ? "danger" : "secondary"} role={failed("services") ? "alert" : undefined}>
            {failed("services") ? "Escolha ao menos um tipo" : "Os tipos de projeto que recebem esta pesquisa"}
          </Text>
        </div>
        <ul className={styles.choices}>
          {services.map((service) => (
            <li key={service}>
              <Checkbox checked={survey.services.includes(service)} onChange={(event) => onSurvey({ services: event.target.checked ? [...survey.services, service] : survey.services.filter((item) => item !== service) })}>
                {serviceLabels[service].label}
              </Checkbox>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="pesquisa-caminhos">
        <Text as="h2" id="pesquisa-caminhos" variant="headline" weight="semibold">
          Caminhos
        </Text>
        <BuilderSwitchRow title="Link aberto" description="Aceita resposta sem envio individual, como um link na assinatura do e-mail." checked={survey.publicLink} onChange={(publicLink) => onSurvey({ publicLink })} />
        {survey.publicLink &&
          (link ? (
            <div className={styles.linkBox}>
              <code>{link}</code>
              <IconButton label="Copiar link aberto" variant="ghost" size="sm" onClick={() => onCopy?.(link)}>
                <CopyIcon />
              </IconButton>
            </div>
          ) : (
            <Text variant="footnote" tone="secondary">
              Salve a pesquisa para gerar o link aberto.
            </Text>
          ))}
        <BuilderSwitchRow title="Convidar promotores para um depoimento" description="Quem dá 9 ou 10 vê o botão de deixar um depoimento para o portfólio." checked={survey.testimonial} onChange={(testimonial) => onSurvey({ testimonial })} />
      </section>

      <section className={styles.section} aria-labelledby="pesquisa-conferencia">
        <div className={styles.sectionHead}>
          <Text as="h2" id="pesquisa-conferencia" variant="headline" weight="semibold">
            Conferência
          </Text>
          <Text as="span" variant="footnote" tone="secondary">
            {pending.length === 0 ? "Tudo certo para ativar" : `${pending.length} ${pending.length === 1 ? "ponto para rever" : "pontos para rever"}`}
          </Text>
        </div>
        <CheckList items={checks} />
      </section>
    </div>
  );
}
