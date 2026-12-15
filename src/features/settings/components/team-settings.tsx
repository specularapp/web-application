"use client";

import { ArrowCounterClockwiseIcon, CheckCircleIcon, ClockCounterClockwiseIcon, DotsThreeIcon, HourglassIcon, ListBulletsIcon, SquaresFourIcon, TrashIcon, UserPlusIcon, UsersThreeIcon } from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { useMemo, useState } from "react";
import { HeaderAction } from "@/components/layout/app-header";
import { PageToolbar, type PageToolbarFilter } from "@/components/layout/page-toolbar";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, DataTableEmptyValue, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu, type DropdownItem, type DropdownSection } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { Text } from "@/components/ui/text";
import type { AiUsage } from "@/features/ai/summary";
import type { MemberGoal } from "@/features/goals/summary";
import { invitableRoleOptions, memberRoleOptions, roleBadges, roleLabels } from "@/features/onboarding/labels";
import { cancelInviteAction, changeInviteRoleAction, changeMemberRoleAction, removeMemberAction } from "@/features/organizations/actions";
import { InviteDialog } from "@/features/organizations/components/invite-dialog";
import type { MemberRole } from "@/features/organizations/schemas";
import type { TeamInvite, TeamMember, TeamState } from "@/features/organizations/service";
import { callAction } from "@/lib/action";
import { formatMoney } from "@/lib/utils/format";
import { slugify } from "@/lib/utils/slug";
import { saveTeamView, type TeamView } from "../team-view-cookie";
import { SettingsPage } from "./settings-page";
import styles from "./team-settings.module.css";

type Row = { kind: "member"; id: string; member: TeamMember } | { kind: "invite"; id: string; invite: TeamInvite };

/* O faturado do mês contra a meta de faturamento da pessoa: o valor, a meta e a barra de quanto já foi. Sem meta,
   só o faturado. */
function GoalCell({ goal }: { goal: MemberGoal | undefined }) {
  if (!goal) return <DataTableEmptyValue />;
  const { revenue } = goal.current;
  const target = goal.targets.revenue;
  if (target <= 0) {
    return (
      <span className={styles.goal}>
        <span>{formatMoney(revenue)}</span>
        <small>Sem meta</small>
      </span>
    );
  }
  const ratio = Math.min(1, revenue / target);
  return (
    <span className={styles.goal}>
      <span>
        {formatMoney(revenue)} de {formatMoney(target)}
      </span>
      <Progress value={ratio} max={1} variant="bar" size="xs" tone={ratio >= 1 ? "success" : ratio >= 0.5 ? "accent" : "warning"} aria-label={`${Math.round(ratio * 100)}% da meta de faturamento`} />
    </span>
  );
}

type RoleFilter = MemberRole | "todas";
type StatusFilter = "todos" | "active" | "pending";

const statusLabels: Record<Exclude<StatusFilter, "todos">, string> = { active: "Ativa", pending: "Pendente" };

const relative = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

/** "28 out", com o ano só quando não é o corrente. */
function joinedLabel(iso: string, now: string) {
  const date = parseISO(iso);
  return format(date, date.getFullYear() === parseISO(now).getFullYear() ? "d MMM" : "d MMM yyyy", { locale: ptBR });
}

/** "há 15 dias", "há 2 meses": quanto tempo desde o último login, contado do agora que a página recebeu. */
function sinceLabel(iso: string, now: string) {
  const minutes = Math.round((Date.parse(iso) - Date.parse(now)) / 60_000);
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return relative.format(days, "day");
  const months = Math.round(days / 30);
  if (Math.abs(months) < 12) return relative.format(months, "month");
  return relative.format(Math.round(days / 365), "year");
}

const nameOf = (row: Row) => (row.kind === "member" ? (row.member.name ?? row.member.email ?? "Sem nome") : (row.invite.name ?? row.invite.email));
const roleOf = (row: Row) => (row.kind === "member" ? row.member.role : row.invite.role);
const statusOf = (row: Row): Exclude<StatusFilter, "todos"> => (row.kind === "member" ? "active" : "pending");
const emailOf = (row: Row) => (row.kind === "member" ? row.member.email : row.invite.email);
const headlineOf = (row: Row) => (row.kind === "member" ? (row.member.headline ?? null) : null);
const avatarOf = (row: Row) => (row.kind === "member" ? (row.member.avatarUrl ?? undefined) : undefined);
const seenOf = (row: Row) => (row.kind === "member" ? (row.member.lastSeenAt ?? null) : null);

const viewOptions = [
  { value: "tabela", label: "Ver em tabela", icon: <ListBulletsIcon /> },
  { value: "grade", label: "Ver em cartões", icon: <SquaresFourIcon /> },
];

function RoleBadge({ row }: { row: Row }) {
  const badge = roleBadges[roleOf(row)];
  const Glyph = badge.icon;
  return (
    <Badge tone={badge.tone} size="sm" icon={<Glyph />}>
      {roleLabels[roleOf(row)]}
    </Badge>
  );
}

function StatusBadge({ row }: { row: Row }) {
  return row.kind === "member" ? (
    <Badge tone="success" size="sm" icon={<CheckCircleIcon />}>
      Ativa
    </Badge>
  ) : (
    <Badge tone="warning" size="sm" icon={<HourglassIcon />}>
      Pendente
    </Badge>
  );
}

/** A entrada na equipe, ou a data do convite para quem ainda não entrou. */
function joinedText(row: Row, now: string) {
  if (row.kind === "invite") return row.invite.invitedAt ? `Convidada em ${joinedLabel(row.invite.invitedAt, now)}` : "Convidada";
  return row.member.joinedAt ? joinedLabel(row.member.joinedAt, now) : "Sem data";
}

function seenText(row: Row, now: string) {
  const seen = seenOf(row);
  if (seen) return sinceLabel(seen, now);
  return row.kind === "invite" ? "Ainda não entrou" : "Sem registro";
}

/**
 * A página de membros da equipe (2026-09-17; refeita em 2026-12-06, a pedido: "coloque o search bar, o convidar pessoa
 * fica no header e abre modal, todos os membros ficam como tabela", e depois "coloque a visualização por card também").
 * A busca da casa com os filtros de permissão e de situação, o seletor de visão, o convite no topo fixo, que abre a
 * janela, e todo mundo numa tabela ou em cartões: quem já entrou e quem foi convidado, com a função, a permissão, a
 * situação, a entrada e o último acesso. O leque de cada linha troca a permissão (só o
 * dono, como manda a policy) e tira a pessoa ou cancela o convite (dono e administrador).
 */
export function TeamSettings({ team, members, invites, viewer, ai, now, view, goals = [] }: TeamState & { ai: AiUsage; now: string; view: TeamView; /** A meta e o faturado de cada pessoa no mês, para a coluna e o cartão. */ goals?: MemberGoal[] }) {
  if (!team) {
    return (
      <SettingsPage ai={ai}>
        <EmptyState icon={UsersThreeIcon} title="Você ainda não está numa equipe" description="Crie a sua pelo seletor de equipe, no topo do menu." />
      </SettingsPage>
    );
  }

  /* Uma chave por equipe: trocando de equipe pelo seletor a página só recebe props novas, sem navegar, e sem isto a
     lista seguiria sendo a da equipe anterior enquanto as ações já iriam para a nova. */
  return (
    <SettingsPage ai={ai}>
      <TeamTable key={team.id} organizationId={team.id} members={members} invites={invites} viewer={viewer} now={now} initialView={view} goals={goals} />
    </SettingsPage>
  );
}

type TeamTableProps = { organizationId: string; members: TeamMember[]; invites: TeamInvite[]; viewer: TeamMember; now: string; initialView: TeamView; goals: MemberGoal[] };

function TeamTable({ organizationId, members, invites, viewer, now, initialView, goals }: TeamTableProps) {
  const { toast } = useToast();
  const [people, setPeople] = useState(members);
  const [pending, setPending] = useState(invites);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("todas");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("todos");
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<{ row: Row; busy: boolean } | null>(null);
  const [view, setView] = useState<TeamView>(initialView);

  const changeView = (next: TeamView) => {
    setView(next);
    saveTeamView(next);
  };

  const canManage = viewer.role === "owner" || viewer.role === "admin";
  /* Trocar o papel de quem já está na equipe é só do dono: a policy de update de `organization_members` exige owner. */
  const canSetRole = viewer.role === "owner";
  const owners = people.filter((person) => person.role === "owner").length;

  const rows = useMemo<Row[]>(
    () => [
      ...people.map((member) => ({ kind: "member" as const, id: member.userId, member })),
      ...pending.map((invite) => ({ kind: "invite" as const, id: invite.id, invite })),
    ],
    [people, pending],
  );

  const visible = useMemo(() => {
    const term = slugify(query.trim(), 80);
    return rows.filter((row) => {
      if (roleFilter !== "todas" && roleOf(row) !== roleFilter) return false;
      if (statusFilter !== "todos" && statusOf(row) !== statusFilter) return false;
      if (!term) return true;
      return slugify(`${nameOf(row)} ${emailOf(row) ?? ""} ${headlineOf(row) ?? ""} ${roleLabels[roleOf(row)]}`, 600).includes(term);
    });
  }, [rows, query, roleFilter, statusFilter]);

  const updateRole = async (userId: string, next: MemberRole) => {
    const previous = people;
    setPeople((current) => current.map((person) => (person.userId === userId ? { ...person, role: next } : person)));
    const result = await callAction(changeMemberRoleAction({ organizationId, userId, role: next }));
    if (!result.ok) {
      setPeople(previous);
      toast({ title: "Não foi possível trocar a permissão", description: result.error, tone: "danger" });
    }
  };

  const updateInviteRole = async (inviteId: string, next: MemberRole) => {
    if (next === "owner") return;
    const previous = pending;
    setPending((current) => current.map((item) => (item.id === inviteId ? { ...item, role: next } : item)));
    const result = await callAction(changeInviteRoleAction({ organizationId, inviteId, role: next }));
    if (!result.ok) {
      setPending(previous);
      toast({ title: "Não foi possível trocar a permissão", description: result.error, tone: "danger" });
    }
  };

  const confirmRemoval = async () => {
    if (!removing) return;
    const { row } = removing;
    setRemoving({ row, busy: true });
    const label = nameOf(row);
    if (row.kind === "member") {
      const result = await callAction(removeMemberAction({ organizationId, userId: row.member.userId }));
      if (!result.ok) {
        setRemoving({ row, busy: false });
        toast({ title: "Não foi possível remover", description: result.error, tone: "danger" });
        return;
      }
      setPeople((current) => current.filter((person) => person.userId !== row.member.userId));
      toast({ title: "Pessoa removida", description: `${label} saiu da equipe.`, tone: "success" });
    } else {
      const result = await callAction(cancelInviteAction({ organizationId, inviteId: row.invite.id }));
      if (!result.ok) {
        setRemoving({ row, busy: false });
        toast({ title: "Não foi possível cancelar", description: result.error, tone: "danger" });
        return;
      }
      setPending((current) => current.filter((item) => item.id !== row.invite.id));
      toast({ title: "Convite cancelado", description: `${label} saiu da lista de pendentes.`, tone: "success" });
    }
    setRemoving(null);
  };

  const menuOf = (row: Row): DropdownSection[] => {
    const sections: DropdownSection[] = [];
    if (row.kind === "member") {
      const lastOwner = row.member.role === "owner" && owners === 1;
      if (canSetRole && !lastOwner) {
        sections.push({
          id: "permissao",
          label: "Permissão",
          items: memberRoleOptions.map((option) => ({
            id: option.value,
            label: option.label,
            icon: roleBadges[option.value].icon,
            selected: row.member.role === option.value,
            onSelect: () => void (row.member.role !== option.value && updateRole(row.member.userId, option.value)),
          })),
        });
      }
      if (canManage && row.member.userId !== viewer.userId && !lastOwner) {
        sections.push({ id: "remover", items: [{ id: "remover", label: "Remover da equipe", icon: TrashIcon, tone: "danger", onSelect: () => setRemoving({ row, busy: false }) }] });
      }
    } else if (canManage) {
      sections.push({
        id: "permissao",
        label: "Permissão",
        items: invitableRoleOptions.map((option) => ({
          id: option.value,
          label: option.label,
          icon: roleBadges[option.value].icon,
          selected: row.invite.role === option.value,
          onSelect: () => void (row.invite.role !== option.value && updateInviteRole(row.invite.id, option.value)),
        })),
      });
      sections.push({ id: "cancelar", items: [{ id: "cancelar", label: "Cancelar convite", icon: TrashIcon, tone: "danger", onSelect: () => setRemoving({ row, busy: false }) }] });
    }
    return sections;
  };

  const titleOf = (row: Row) => (row.kind === "member" && row.member.userId === viewer.userId ? `${nameOf(row)} (você)` : nameOf(row));

  /** O leque da linha e do cartão; nada quando quem vê não pode mexer em ninguém ali. */
  const actionsOf = (row: Row) => {
    const sections = menuOf(row);
    if (sections.length === 0) return null;
    return <DropdownMenu label={`Opções de ${nameOf(row)}`} triggerLabel={`Mais opções de ${nameOf(row)}`} icon={<DotsThreeIcon weight="bold" />} size="sm" searchable={false} sections={sections} />;
  };

  const goalOf = (row: Row) => (row.kind === "member" ? goals.find((goal) => goal.userId === row.member.userId) : undefined);

  const columns: DataTableColumn<Row>[] = [
    {
      id: "person",
      header: "Pessoa",
      sortable: true,
      sortValue: nameOf,
      cell: (row) => (
        <DataTableTitle title={titleOf(row)} caption={emailOf(row) ?? undefined} media={<Avatar name={nameOf(row)} src={avatarOf(row)} seed={emailOf(row) ?? row.id} size="xs" />} />
      ),
    },
    {
      id: "headline",
      header: "Função",
      hideBelow: "md",
      sortable: true,
      sortValue: (row) => headlineOf(row) ?? "",
      cell: (row) => {
        const headline = headlineOf(row);
        return headline ? (
          <Text as="span" variant="footnote" truncate>
            {headline}
          </Text>
        ) : (
          <Text as="span" variant="footnote" tone="tertiary">
            Não informada
          </Text>
        );
      },
    },
    {
      id: "role",
      header: "Permissão",
      sortable: true,
      sortValue: (row) => roleLabels[roleOf(row)],
      cell: (row) => <RoleBadge row={row} />,
    },
    {
      id: "status",
      header: "Status",
      sortable: true,
      sortValue: statusOf,
      cell: (row) => <StatusBadge row={row} />,
    },
    /* O faturado do mês de cada pessoa contra a meta dela (2026-12-14, a pedido: "ver como está cada funcionário em
       relação a faturado e meta dentro de membros"). Convite pendente ainda não fatura. */
    {
      id: "goal",
      header: "Faturado e meta",
      width: "14rem",
      hideBelow: "md",
      sortable: true,
      sortValue: (row) => goalOf(row)?.current.revenue ?? -1,
      cell: (row) => <GoalCell goal={goalOf(row)} />,
    },
    {
      id: "joined",
      header: "Entrou em",
      hideBelow: "lg",
      sortable: true,
      sortValue: (row) => (row.kind === "member" ? (row.member.joinedAt ?? "") : (row.invite.invitedAt ?? "")),
      cell: (row) => (
        <Text as="span" variant="footnote" tone={row.kind === "invite" ? "secondary" : undefined}>
          {joinedText(row, now)}
        </Text>
      ),
    },
    {
      id: "seen",
      header: "Último acesso",
      hideBelow: "lg",
      sortable: true,
      sortValue: (row) => seenOf(row) ?? "",
      cell: (row) => (
        <span className={styles.seen}>
          <ClockCounterClockwiseIcon aria-hidden="true" />
          <Text as="span" variant="footnote" tone={seenOf(row) ? undefined : "tertiary"}>
            {seenText(row, now)}
          </Text>
        </span>
      ),
    },
  ];

  const roleFilterLabel = roleFilter === "todas" ? null : roleLabels[roleFilter];
  const statusFilterLabel = statusFilter === "todos" ? null : statusLabels[statusFilter];

  const filterSections: DropdownSection[] = [
    {
      id: "permissao",
      label: "Permissão",
      items: [
        { id: "role-todas", label: "Todas", selected: roleFilter === "todas", keepOpen: true, onSelect: () => setRoleFilter("todas") },
        ...memberRoleOptions.map<DropdownItem>((option) => ({
          id: `role-${option.value}`,
          label: option.label,
          icon: roleBadges[option.value].icon,
          count: rows.filter((row) => roleOf(row) === option.value).length,
          selected: roleFilter === option.value,
          keepOpen: true,
          onSelect: () => setRoleFilter(option.value),
        })),
      ],
    },
    {
      id: "status",
      label: "Status",
      items: [
        { id: "status-todos", label: "Todos", selected: statusFilter === "todos", keepOpen: true, onSelect: () => setStatusFilter("todos") },
        { id: "status-active", label: "Ativa", icon: CheckCircleIcon, count: people.length, selected: statusFilter === "active", keepOpen: true, onSelect: () => setStatusFilter("active") },
        { id: "status-pending", label: "Pendente", icon: HourglassIcon, count: pending.length, selected: statusFilter === "pending", keepOpen: true, onSelect: () => setStatusFilter("pending") },
      ],
    },
    ...(roleFilterLabel || statusFilterLabel
      ? [
          {
            id: "reset",
            items: [
              {
                id: "reset",
                label: "Limpar filtros",
                icon: ArrowCounterClockwiseIcon,
                onSelect: () => {
                  setRoleFilter("todas");
                  setStatusFilter("todos");
                },
              },
            ],
          },
        ]
      : []),
  ];

  const activeFilters: PageToolbarFilter[] = [
    ...(roleFilterLabel && roleFilter !== "todas" ? [{ id: "permissao", label: roleFilterLabel, icon: roleBadges[roleFilter].icon, onClear: () => setRoleFilter("todas") }] : []),
    ...(statusFilterLabel ? [{ id: "status", label: statusFilterLabel, icon: statusFilter === "active" ? CheckCircleIcon : HourglassIcon, onClear: () => setStatusFilter("todos") }] : []),
  ];

  const removingName = removing ? nameOf(removing.row) : "";

  const nobody = (
    <Text variant="footnote" tone="secondary">
      Ninguém com esse nome, e-mail ou função.
    </Text>
  );

  return (
    <>
      <PageToolbar
        search={{ value: query, onChange: setQuery, placeholder: "Buscar por nome, e-mail ou função", label: "Buscar pessoas da equipe" }}
        filters={filterSections}
        activeFilters={activeFilters}
        view={{ value: view, options: viewOptions, onChange: (next) => changeView(next === "grade" ? "grade" : "tabela"), label: "Jeito de ver os membros" }}
        action={canManage ? <HeaderAction label="Convidar pessoa" full icon={UserPlusIcon} onClick={() => setInviting(true)} /> : undefined}
      />

      {view === "tabela" ? (
        <DataTable label="Membros da equipe" rows={visible} rowKey={(row) => row.id} columns={columns} actions={actionsOf} empty={nobody} />
      ) : visible.length === 0 ? (
        <div className={styles.nobody}>{nobody}</div>
      ) : (
        <ul className={styles.grid} aria-label="Membros da equipe">
          {visible.map((row) => (
            <li key={row.id} className={styles.card}>
              <div className={styles.cardHead}>
                <StatusBadge row={row} />
                <span className={styles.cardMenu}>{actionsOf(row)}</span>
              </div>
              <div className={styles.identity}>
                <Avatar name={nameOf(row)} src={avatarOf(row)} seed={emailOf(row) ?? row.id} size="lg" className={styles.photo} />
                <Text as="p" variant="subheadline" weight="semibold" truncate className={styles.cardName}>
                  {titleOf(row)}
                </Text>
                <Text as="p" variant="caption1" tone="tertiary" truncate className={styles.cardName}>
                  {headlineOf(row) ?? emailOf(row)}
                </Text>
              </div>
              <div className={styles.cardRole}>
                <RoleBadge row={row} />
              </div>
              <dl className={styles.facts}>
                <div className={styles.fact}>
                  <dt>{row.kind === "invite" ? "Convite" : "Entrou em"}</dt>
                  <dd>{row.kind === "invite" && row.invite.invitedAt ? joinedLabel(row.invite.invitedAt, now) : joinedText(row, now)}</dd>
                </div>
                {row.kind === "member" && goalOf(row) && (
                  <div className={styles.fact}>
                    <dt>Faturado no mês</dt>
                    <dd>
                      <GoalCell goal={goalOf(row)} />
                    </dd>
                  </div>
                )}
                <div className={styles.fact}>
                  <dt>Último acesso</dt>
                  <dd>{seenText(row, now)}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}

      {canManage && (
        <InviteDialog
          open={inviting}
          onClose={() => setInviting(false)}
          organizationId={organizationId}
          onInvited={(invite) => setPending((current) => [...current.filter((item) => item.email !== invite.email), invite])}
        />
      )}

      <ConfirmDialog
        open={removing !== null}
        title={removing?.row.kind === "invite" ? "Cancelar o convite?" : `Remover ${removingName}?`}
        description={
          removing?.row.kind === "invite"
            ? `O link que ${removingName} recebeu deixa de funcionar.`
            : `${removingName} perde o acesso à equipe na hora. Dá para convidar de novo depois.`
        }
        confirmLabel={removing?.row.kind === "invite" ? "Cancelar convite" : "Remover"}
        pendingLabel={removing?.row.kind === "invite" ? "Cancelando" : "Removendo"}
        cancelLabel="Voltar"
        pending={removing?.busy}
        onClose={() => setRemoving(null)}
        onConfirm={() => void confirmRemoval()}
      />
    </>
  );
}
