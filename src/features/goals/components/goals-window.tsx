"use client";

import { ArrowsClockwiseIcon, CalendarBlankIcon, CheckIcon, PercentIcon, TargetIcon, UsersThreeIcon } from "@/components/ui/icon";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { callAction } from "@/lib/action";
import { onlyDigits } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import { loadMemberGoalsAction, saveGoalsAction, saveMemberGoalsAction } from "../actions";
import { commissionBases, commissionOf, goalMetricValues, goalMetrics, memberRatio, monthName, overallRatio, rateLabel, type GoalMetric, type GoalsSummary, type MemberGoal } from "../summary";
import { CommissionEditor, draftOf, planFrom, type PlanDraft } from "./commission-editor";
import { GoalSeal } from "./goal-seal";
import styles from "./goals-window.module.css";

export type GoalsWindowProps = { summary: GoalsSummary; onClose: () => void };

type Values = Record<GoalMetric, string>;

const placeholders: Record<GoalMetric, string> = { revenue: "Sem meta", newClients: "Sem meta", approvedQuotes: "Sem meta" };

/**
 * O ajuste das metas na janela em segmentos da casa, como todo cadastro: o selo e o mês na identidade, os três
 * alvos da equipe no primeiro quadro e, no segundo, os mesmos três para cada colaborador (2026-12-14, a pedido:
 * "definir a meta de cada colaborador no meu time"), com o que cada um já fez no mês. O terceiro quadro é a comissão:
 * a regra da equipe, a própria de quem tem, e quanto cada um já fez de comissão no mês. Vazio é métrica sem meta, que o painel deixa de mostrar. O alvo vale para todo mês até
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

  /* As metas dos colaboradores chegam com a janela aberta: o painel só carrega a da equipe. O que a pessoa digita
     fica por colaborador, e só quem teve o alvo mexido volta para o servidor. */
  const [members, setMembers] = useState<MemberGoal[] | null>(null);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [memberValues, setMemberValues] = useState<Record<string, Values>>({});
  /* A comissão: a regra da equipe, que vale para todos, e a própria de quem tem uma. Na regra própria, a chave
     ausente é "não mexi", e nula é "voltou a seguir a equipe". */
  const [teamPlan, setTeamPlan] = useState<PlanDraft | null>(null);
  const [memberPlans, setMemberPlans] = useState<Record<string, PlanDraft | null>>({});
  useEffect(() => {
    let alive = true;
    void callAction(loadMemberGoalsAction()).then((result) => {
      if (!alive) return;
      if (!result.ok) {
        setMembers([]);
        setMembersError(result.error);
        return;
      }
      setMembers(result.members);
      setTeamPlan(draftOf(result.commission));
    });
    return () => {
      alive = false;
    };
  }, []);

  const valuesOf = (member: MemberGoal): Values =>
    memberValues[member.userId] ?? (Object.fromEntries(goalMetricValues.map((metric) => [metric, member.targets[metric] > 0 ? String(member.targets[metric]) : ""])) as Values);
  const setMember = (member: MemberGoal, metric: GoalMetric, value: string) => setMemberValues((current) => ({ ...current, [member.userId]: { ...valuesOf(member), [metric]: onlyDigits(value) } }));
  const targetsChanged = (member: MemberGoal) => member.userId in memberValues && goalMetricValues.some((metric) => Number(memberValues[member.userId][metric] || 0) !== member.targets[metric]);
  /* A regra própria em vigor na tela: a que a pessoa mexeu agora, ou a que veio do servidor. */
  const ownPlan = (member: MemberGoal): PlanDraft | null => (member.userId in memberPlans ? memberPlans[member.userId] : member.commission ? draftOf(member.commission) : null);
  const setOwnPlan = (member: MemberGoal, plan: PlanDraft | null) => setMemberPlans((current) => ({ ...current, [member.userId]: plan }));
  const changed = (members ?? []).filter((member) => targetsChanged(member) || member.userId in memberPlans);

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
        /* A regra de comissão da equipe só vai depois de lida: antes disso a tela não sabe qual era. */
        ...(teamPlan ? { commission: planFrom(teamPlan) } : {}),
      }),
    );
    if (!result.ok) {
      setSaving(false);
      setError(result.error);
      return;
    }
    if (changed.length > 0) {
      const saved = await callAction(
        saveMemberGoalsAction({
          members: changed.map((member) => {
            const targets = valuesOf(member);
            const own = memberPlans[member.userId];
            return {
              userId: member.userId,
              revenue: Number(targets.revenue || 0),
              newClients: Number(targets.newClients || 0),
              approvedQuotes: Number(targets.approvedQuotes || 0),
              /* Quem não teve a comissão mexida vai sem o campo, e a regra dele fica como está. */
              ...(member.userId in memberPlans ? { commission: own ? planFrom(own) : null } : {}),
            };
          }),
        }),
      );
      if (!saved.ok) {
        setSaving(false);
        setError(`A meta da equipe foi salva, mas a dos colaboradores não: ${saved.error}`);
        return;
      }
    }
    setSaving(false);
    toast({
      title: "Metas salvas",
      description: changed.length > 0 ? `A da equipe e a de ${changed.length === 1 ? "1 colaborador" : `${changed.length} colaboradores`}.` : "O selo acompanha o avanço do mês a partir de agora.",
      tone: "success",
    });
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


  const memberField = (member: MemberGoal, metric: GoalMetric, mask: "currency" | "integer") => (
    <Field label={goalMetrics[metric].label}>
      <Input type="text" mask={mask} inputMode="numeric" value={valuesOf(member)[metric]} placeholder="Sem meta" disabled={saving} onChange={(event) => setMember(member, metric, event.target.value)} />
    </Field>
  );

  const team = (
    <WindowForm>
      {members === null ? (
        <Text variant="footnote" tone="secondary" role="status">
          Lendo as metas dos colaboradores
        </Text>
      ) : membersError ? (
        <WindowFormAlert>{membersError}</WindowFormAlert>
      ) : (
        members.map((member) => {
          const ratio = memberRatio(member);
          return (
            <WindowFormSection key={member.userId}>
              <p className={styles.member}>
                <Avatar name={member.name} src={member.avatarUrl ?? undefined} seed={member.userId} size="sm" />
                <span className={styles.memberName}>{member.name}</span>
                <span className={styles.memberRatio}>{ratio === null ? "Sem meta" : `${Math.round(ratio * 100)}% do mês`}</span>
              </p>
              {memberField(member, "revenue", "currency")}
              <Text variant="caption1" tone="tertiary">
                Feito no mês: {formatMoney(member.current.revenue)}
              </Text>
              <WindowFormRow>
                {memberField(member, "newClients", "integer")}
                {memberField(member, "approvedQuotes", "integer")}
              </WindowFormRow>
              <Text variant="caption1" tone="tertiary">
                Feito no mês: {member.current.newClients === 1 ? "1 cliente novo" : `${member.current.newClients} clientes novos`} e{" "}
                {member.current.approvedQuotes === 1 ? "1 orçamento aprovado" : `${member.current.approvedQuotes} orçamentos aprovados`}
              </Text>
            </WindowFormSection>
          );
        })
      )}
    </WindowForm>
  );

  /* A comissão do mês de cada um, pela regra em vigor na tela, para a pessoa ver o efeito do que está definindo. */
  const commission = (
    <WindowForm>
      {members === null || teamPlan === null ? (
        <Text variant="footnote" tone="secondary" role="status">
          Lendo as regras de comissão
        </Text>
      ) : membersError ? (
        <WindowFormAlert>{membersError}</WindowFormAlert>
      ) : (
        <>
          <WindowFormSection title="Regra da equipe">
            <CommissionEditor draft={teamPlan} onChange={setTeamPlan} disabled={saving} owner="a equipe" />
          </WindowFormSection>
          {members.map((member) => {
            const own = ownPlan(member);
            const result = commissionOf(planFrom(own ?? teamPlan), { revenue: member.current.revenue, netSales: member.netSales });
            const base = planFrom(own ?? teamPlan).base;
            return (
              <WindowFormSection key={member.userId}>
                <p className={styles.member}>
                  <Avatar name={member.name} src={member.avatarUrl ?? undefined} seed={member.userId} size="sm" />
                  <span className={styles.memberName}>{member.name}</span>
                  <span className={styles.memberValue}>{formatMoney(result.value)}</span>
                </p>
                <Text variant="caption1" tone="tertiary">
                  {rateLabel(result.rate)} sobre {formatMoney(result.amount)} de {commissionBases[base].label.toLocaleLowerCase("pt-BR")} no mês
                  {result.tier ? `, no nível de ${formatMoney(result.tier.from)}` : ""}
                </Text>
                <div className={styles.ownRule}>
                  <span aria-hidden="true">Regra própria</span>
                  <Switch size="sm" aria-label={`Regra de comissão própria para ${member.name}`} checked={own !== null} disabled={saving} onChange={(change) => setOwnPlan(member, change.target.checked ? { ...teamPlan, tiers: teamPlan.tiers.map((tier) => ({ ...tier })) } : null)} />
                </div>
                {own && <CommissionEditor draft={own} onChange={(plan) => setOwnPlan(member, plan)} disabled={saving} owner={member.name} />}
              </WindowFormSection>
            );
          })}
        </>
      )}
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
      segments={[
        { id: "goals", label: "Meta da equipe", icon: TargetIcon, content },
        { id: "members", label: "Por colaborador", icon: UsersThreeIcon, content: team },
        { id: "commission", label: "Comissão", icon: PercentIcon, content: commission },
      ]}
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
