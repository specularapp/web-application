"use client";

import { ArrowsClockwiseIcon, CalendarBlankIcon, CheckIcon, TargetIcon } from "@/components/ui/icon";
import { useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { callAction } from "@/lib/action";
import { onlyDigits } from "@/lib/masks";
import { saveGoalsAction } from "../actions";
import { goalMetricValues, goalMetrics, monthName, overallRatio, type GoalMetric, type GoalsSummary } from "../summary";
import { GoalSeal } from "./goal-seal";

export type GoalsWindowProps = { summary: GoalsSummary; onClose: () => void };

type Values = Record<GoalMetric, string>;

const placeholders: Record<GoalMetric, string> = { revenue: "Sem meta", newClients: "Sem meta", approvedQuotes: "Sem meta" };

/**
 * O ajuste das metas na janela em segmentos da casa, como todo cadastro: o selo e o mês na identidade, e os
 * três alvos no quadro. Vazio é métrica sem meta, que o painel deixa de mostrar. O alvo vale para todo mês até
 * alguém mudar, então ninguém precisa voltar aqui no dia primeiro.
 */
export function GoalsWindow({ summary, onClose }: GoalsWindowProps) {
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>(() => {
    const entries = goalMetricValues.map((metric) => [metric, summary.targets[metric] > 0 ? String(summary.targets[metric]) : ""]);
    return Object.fromEntries(entries) as Values;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (metric: GoalMetric, value: string) => setValues((current) => ({ ...current, [metric]: onlyDigits(value) }));
  const percent = Math.round(overallRatio(summary.goals) * 100);
  const month = monthName(summary.month);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await callAction(
      saveGoalsAction({
        revenue: Number(values.revenue || 0),
        newClients: Number(values.newClients || 0),
        approvedQuotes: Number(values.approvedQuotes || 0),
      }),
    );
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast({ title: "Metas salvas", description: "O selo acompanha o avanço do mês a partir de agora.", tone: "success" });
    onClose();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void save();
  };

  const close = () => {
    if (!saving) onClose();
  };

  const floating: FloatingActions = {
    primary: { label: saving ? "Salvando" : "Salvar metas", icon: <CheckIcon weight="bold" />, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Fechar", onClick: close },
  };

  const field = (metric: GoalMetric, mask: "currency" | "integer") => (
    <Field label={goalMetrics[metric].label}>
      <Input
        type="text"
        name={metric}
        mask={mask}
        inputMode="numeric"
        value={values[metric]}
        placeholder={placeholders[metric]}
        disabled={saving}
        onChange={(event) => set(metric, event.target.value)}
      />
    </Field>
  );

  const content = (
    <WindowForm>
      <WindowFormSection title="Dinheiro">{field("revenue", "currency")}</WindowFormSection>
      <WindowFormSection title="Clientes e vendas">
        <WindowFormRow>
          {field("newClients", "integer")}
          {field("approvedQuotes", "integer")}
        </WindowFormRow>
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <SegmentedWindow
      open
      onClose={close}
      closeDisabled={saving}
      eyebrow="Metas"
      title={`Metas de ${month}`}
      formRef={form}
      floating={floating}
      onSubmit={submit}
      identity={
        <WindowIdentity
          media={<GoalSeal progress={overallRatio(summary.goals)} />}
          title={`Metas de ${month}`}
          pills={
            <WindowPill tone="value" icon={TargetIcon}>
              {percent}% do mês
            </WindowPill>
          }
          lines={[
            { icon: CalendarBlankIcon, label: summary.daysLeft === 1 ? "Último dia do mês" : `Faltam ${summary.daysLeft} dias` },
            { icon: ArrowsClockwiseIcon, label: "Vale para todo mês até mudar" },
          ]}
        />
      }
      segments={[{ id: "goals", label: "Metas do mês", icon: TargetIcon, content }]}
      footer={
        <>
          {error && <WindowFormAlert>{error}</WindowFormAlert>}
          <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving}>
            {saving ? "Salvando" : "Salvar metas"}
          </Button>
        </>
      }
    />
  );
}
