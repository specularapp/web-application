"use client";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { PlusIcon, XIcon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { WindowFormRow } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Text } from "@/components/ui/text";
import { onlyDigits } from "@/lib/masks";
import { randomId } from "@/lib/utils/id";
import { MAX_COMMISSION_TIERS, commissionBaseValues, commissionBases, type CommissionBase, type CommissionPlan } from "../summary";
import styles from "./goals-window.module.css";

/* A regra de comissão como a tela a edita: os números em dígitos, que é como os campos mascarados da casa trabalham
   (o dinheiro em centavos, a porcentagem em centésimos de ponto percentual). */
export type TierDraft = { key: string; from: string; rate: string };
export type PlanDraft = { base: CommissionBase; rate: string; tiers: TierDraft[] };

const digitsOf = (value: number) => (value > 0 ? String(value) : "");

export const draftOf = (plan: CommissionPlan): PlanDraft => ({
  base: plan.base,
  rate: digitsOf(plan.rate),
  tiers: plan.tiers.map((tier) => ({ key: randomId(), from: digitsOf(tier.from), rate: digitsOf(tier.rate) })),
});

/** A regra pronta para o cálculo e para o servidor: nível sem valor de partida não entra, e a ordem é a do valor. */
export const planFrom = (draft: PlanDraft): CommissionPlan => ({
  base: draft.base,
  rate: Math.min(Number(draft.rate || 0), 10_000),
  tiers: draft.tiers
    .map((tier) => ({ from: Number(tier.from || 0), rate: Math.min(Number(tier.rate || 0), 10_000) }))
    .filter((tier) => tier.from > 0)
    .sort((a, b) => a.from - b.from),
});

type CommissionEditorProps = {
  draft: PlanDraft;
  onChange: (draft: PlanDraft) => void;
  disabled?: boolean;
  /** De quem é a regra, para o nome dos campos no leitor de tela. */
  owner: string;
};

/**
 * Os campos de uma regra de comissão: sobre o que ela é calculada, a porcentagem de partida e os níveis. Todo número
 * é mascarado: a porcentagem com duas casas e o valor do nível em reais. Serve à regra da equipe e à própria de um
 * colaborador.
 */
export function CommissionEditor({ draft, onChange, disabled = false, owner }: CommissionEditorProps) {
  const setTier = (key: string, patch: Partial<TierDraft>) => onChange({ ...draft, tiers: draft.tiers.map((tier) => (tier.key === key ? { ...tier, ...patch } : tier)) });

  return (
    <>
      <WindowFormRow>
        <Field label="Calculada sobre">
          <Select
            label={`Base da comissão de ${owner}`}
            value={draft.base}
            disabled={disabled}
            onChange={(base) => onChange({ ...draft, base })}
            options={commissionBaseValues.map((value) => ({ value, label: commissionBases[value].label, caption: commissionBases[value].hint }))}
          />
        </Field>
        <Field label="Comissão">
          <Input type="text" mask="percent" inputMode="decimal" value={draft.rate} placeholder="0,00" disabled={disabled} onChange={(change) => onChange({ ...draft, rate: onlyDigits(change.target.value) })} />
        </Field>
      </WindowFormRow>

      {draft.tiers.length > 0 && (
        <ul className={styles.tiers}>
          {draft.tiers.map((tier, index) => (
            <li key={tier.key} className={styles.tier}>
              <Field label={`Nível ${index + 1}, a partir de`}>
                <Input type="text" mask="currency" inputMode="decimal" value={tier.from} placeholder="0,00" disabled={disabled} onChange={(change) => setTier(tier.key, { from: onlyDigits(change.target.value) })} />
              </Field>
              <Field label="Comissão">
                <Input type="text" mask="percent" inputMode="decimal" value={tier.rate} placeholder="0,00" disabled={disabled} onChange={(change) => setTier(tier.key, { rate: onlyDigits(change.target.value) })} />
              </Field>
              <IconButton label={`Tirar o nível ${index + 1}`} variant="ghost" size="sm" disabled={disabled} onClick={() => onChange({ ...draft, tiers: draft.tiers.filter((entry) => entry.key !== tier.key) })}>
                <XIcon />
              </IconButton>
            </li>
          ))}
        </ul>
      )}

      <div className={styles.tierFoot}>
        {draft.tiers.length < MAX_COMMISSION_TIERS && (
          <Button variant="outline" size="sm" radius="md" iconStart={<PlusIcon />} disabled={disabled} onClick={() => onChange({ ...draft, tiers: [...draft.tiers, { key: randomId(), from: "", rate: "" }] })}>
            Adicionar nível
          </Button>
        )}
        <Text variant="caption1" tone="tertiary">
          Atingido um nível no mês, a porcentagem dele vale para o valor inteiro, e não só para o que passou dele.
        </Text>
      </div>
    </>
  );
}
