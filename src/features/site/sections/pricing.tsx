"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRightIcon, CheckIcon } from "@/components/ui/icon";
import { cycleMonths, formatPrice, plans, YEARLY_DISCOUNT, type BillingCycle, type PlanId } from "@/features/billing/plans";
import { siteLinks, type SiteCopy } from "../content";
import styles from "./pricing.module.css";

const money = (cents: number) => `R$ ${formatPrice(cents)}`;

/**
 * "Preços" (refeita em 2026-12-11, a pedido: "um design bonitinho e fiel igual à referência", a página de preços
 * da OpenBot). O desenho é o de lá: o título com o seletor de ciclo e um quadro de borda acesa com duas colunas,
 * a dos planos em linhas, a escolhida com cantoneiras, o resumo de cada coluna embaixo e o total com a ação no
 * pé. As duas faixas, a do gratuito em cima e a de equipes embaixo, saíram a pedido. O conteúdo é o daqui: os três planos de
 * `features/billing/plans.ts`, que é a fonte do preço e dos recursos, então o site nunca diz preço diferente do
 * que a conta mostra. Não há moeda para trocar (o preço é em reais) nem contador de membros (o catálogo só diz
 * quanto custa cada membro a mais do Alliance, e isso vai escrito no recurso).
 *
 * É componente de cliente porque o ciclo e o plano se escolhem ali: a coluna da direita mostra o que o plano
 * escolhido libera, e o resumo refaz a conta (o preço cheio, o desconto do anual, o total do ano e a economia),
 * toda ela aritmética do catálogo. Os planos são botões de rádio de verdade, com o desenho por baixo.
 */
export function PricingSection({ pricing, planText, ui }: { pricing: SiteCopy["pricing"]; planText: SiteCopy["plans"]; ui: SiteCopy["ui"] }) {
  const group = useId();
  const [cycle, setCycle] = useState<BillingCycle>("yearly");
  const [selected, setSelected] = useState<PlanId>(plans.find((plan) => plan.popular)?.id ?? plans[0].id);
  const plan = plans.find((entry) => entry.id === selected) ?? plans[0];

  const yearly = cycle === "yearly";
  const paid = plan.price.monthly > 0;
  const price = plan.price[cycle];
  const full = plan.price.monthly;
  const year = price * cycleMonths.yearly;
  const saving = (full - plan.price.yearly) * cycleMonths.yearly;
  const off = pricing.off.replace("{discount}", String(YEARLY_DISCOUNT));

  return (
    <section id="precos" className={styles.root} aria-labelledby="site-precos">
      <div className={styles.head} data-reveal="">
        <h2 id="site-precos" className={styles.title}>
          {pricing.title}
        </h2>
        <div className={styles.segment} role="radiogroup" aria-label={pricing.cycle}>
          {(["monthly", "yearly"] as const).map((value) => (
            <label key={value} className={styles.choice}>
              <input type="radio" name={`${group}-cycle`} checked={cycle === value} onChange={() => setCycle(value)} />
              <span>{pricing[value]}</span>
            </label>
          ))}
        </div>
      </div>

      <div id="planos" className={styles.board} data-reveal="">
        <div className={styles.column}>
          <div className={styles.columnHead}>
            <h3>
              {pricing.plan}
              <em className={styles.off}>{off}</em>
            </h3>
            <p>{pricing.planText}</p>
          </div>
          <div className={styles.rows} role="radiogroup" aria-label={pricing.plan}>
            {plans.map((entry) => {
              const text = planText[entry.id];
              const cut = yearly && entry.price.yearly < entry.price.monthly;
              return (
                /* A linha inteira é o alvo do rádio, que fica por cima dela, invisível, com o nome e o preço na voz. */
                <div key={entry.id} className={styles.row} data-selected={entry.id === selected ? "" : undefined}>
                  <input type="radio" name={`${group}-plan`} aria-label={`${text.name}, ${money(entry.price[cycle])}`} checked={entry.id === selected} onChange={() => setSelected(entry.id)} />
                  <span className={styles.dot} aria-hidden="true" />
                  <span className={styles.rowCopy}>
                    <strong>
                      {text.name}
                      {entry.popular && <em className={styles.tag}>{ui.popular}</em>}
                    </strong>
                    <span>{text.features[0]?.label}</span>
                  </span>
                  <span className={styles.rowPrice}>
                    <span className={styles.figure}>
                      {cut && <s>{money(entry.price.monthly)}</s>}
                      <b>{money(entry.price[cycle])}</b>
                    </span>
                    <small>{entry.price.monthly === 0 ? ui.freeNote : yearly ? pricing.billedYearly : ui.perMonth}</small>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className={styles.column}>
          <div className={styles.columnHead}>
            <h3>{pricing.included}</h3>
            <p>{pricing.includedText.replace("{plan}", planText[plan.id].name)}</p>
          </div>
          {/* Uma lista só, de fios finos, que entra em cascata a cada troca de plano (a chave refaz a lista). */}
          <ul key={plan.id} className={styles.includes} aria-live="polite">
            {planText[plan.id].features.map((feature) => (
              <li key={feature.label} className={styles.feature}>
                <span className={styles.check} aria-hidden="true">
                  <CheckIcon weight="bold" />
                </span>
                <strong>{feature.label}</strong>
                {feature.note && <small>{feature.note}</small>}
              </li>
            ))}
          </ul>
        </div>

        {/* O resumo de cada coluna: a conta do plano de um lado, a do ano do outro. */}
        <dl className={styles.summary}>
          <div>
            <dt>{planText[plan.id].name}</dt>
            <dd>{money(full)}</dd>
          </div>
          {yearly && paid && (
            <div data-tone="good">
              <dt>{pricing.discount.replace("{discount}", String(YEARLY_DISCOUNT))}</dt>
              <dd>− {money(full - price)}</dd>
            </div>
          )}
        </dl>
        <dl className={styles.summary}>
          <div>
            <dt>{pricing.yearTotal}</dt>
            <dd>{money(year)}</dd>
          </div>
          {yearly && paid && (
            <div data-tone="good">
              <dt>{pricing.saving}</dt>
              <dd>− {money(saving)}</dd>
            </div>
          )}
        </dl>

        <div className={styles.foot}>
          <p className={styles.total}>
            <span>{pricing.total}</span>
            <b>{money(price)}</b>
            <small>{!paid ? ui.freeNote : yearly ? pricing.billedYearly : ui.perMonth}</small>
          </p>
          <Button href={siteLinks.signup} radius="full" iconEnd={<ArrowRightIcon />}>
            {ui.start}
          </Button>
        </div>
      </div>

    </section>
  );
}
