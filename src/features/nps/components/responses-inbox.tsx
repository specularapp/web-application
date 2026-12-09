"use client";

import { ChatsCircleIcon, MagnifyingGlassIcon, PaperPlaneTiltIcon, SlidersHorizontalIcon, TimerIcon, TrayIcon, UserIcon, XIcon } from "@/components/ui/icon";
import { useMemo, useState, type CSSProperties } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, type DropdownSection, type DropdownTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { Tooltip } from "@/components/ui/tooltip";
import inbox from "@/features/inbox/components/inbox.module.css";
import { useMediaQuery } from "@/hooks/use-media-query";
import { usePresence } from "@/hooks/use-presence";
import { slugify } from "@/lib/utils/slug";
import { periodLabels, type NpsPeriod } from "../analytics";
import { DAY, channelLabels, groupOf, serviceLabels, services, timeAgo, treatmentIsOpen, treatmentLabels } from "../labels";
import { callAction } from "@/lib/action";
import { openTreatmentAction } from "../actions";
import { persistTreatment } from "./persist-treatment";
import type { NpsChannel, NpsData, NpsResponse, NpsService, Treatment } from "../types";
import { NPS_BASE, ScoreBubble } from "./parts";
import { ResponseProfile, ResponseThread } from "./response-thread";
import styles from "./responses.module.css";

type Cut = "all" | "waiting" | "detractor" | "passive" | "promoter" | "comment";

const PAGE = 30;
/* Os mesmos cortes da caixa do WhatsApp: a ficha ao lado só a partir de 90rem, e abaixo de 64rem um painel por vez. */
const WIDE_QUERY = "(min-width: 90.0625rem)";
const SINGLE_QUERY = "(max-width: 63.9375rem)";
const periods: NpsPeriod[] = ["30", "90", "180", "365", "all"];

/* O botão de filtros vestido como o campo de busca ao lado, igual ao da caixa de conversas. */
const FILTER_TRIGGER: DropdownTrigger = { variant: "outline", radius: "md", foreground: "var(--color-label-secondary)" };

const step = (index: number) => ({ "--i": index }) as CSSProperties;

/**
 * As respostas do NPS no desenho da caixa do WhatsApp e do Instagram (2026-12-06, a pedido: "na mesma pegada"): a lista
 * com o título, a busca e os filtros, quem espera atendimento no topo, o atendimento no meio sobre o fundo pontilhado e
 * a ficha da resposta à direita, que abre e fecha pelo topo. A lista recolhe num trilho de fotos. Abaixo de 90rem a
 * ficha flutua sobre o atendimento; abaixo de 64rem a lista e o atendimento trocam de lugar.
 */
export function ResponsesInbox({ data, initialId }: { data: NpsData; initialId?: string }) {
  const { toast } = useToast();
  const single = useMediaQuery(SINGLE_QUERY);
  const wide = useMediaQuery(WIDE_QUERY);
  const [treatments, setTreatments] = useState(data.treatments);
  const [seenTreatments, setSeenTreatments] = useState(data.treatments);
  if (seenTreatments !== data.treatments) {
    setSeenTreatments(data.treatments);
    setTreatments(data.treatments);
  }
  const [selected, setSelected] = useState<string | null>(initialId && data.responses.some((response) => response.id === initialId) ? initialId : null);
  const [threadOpen, setThreadOpen] = useState(Boolean(initialId));
  /* A ficha segue a largura até a pessoa abrir ou fechar; dali em diante vale a escolha dela. */
  const [panelChoice, setPanelChoice] = useState<boolean | null>(null);
  const [listClosed, setListClosed] = useState(false);
  /* Liga a animação do conteúdo da lista só depois que a pessoa recolhe ou abre: na primeira carga ela não pisca. */
  const [listMoved, setListMoved] = useState(false);
  const [cut, setCut] = useState<Cut>("all");
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState<NpsPeriod>("90");
  const [channels, setChannels] = useState<NpsChannel[]>([]);
  const [service, setService] = useState<NpsService | "all">("all");
  const [limit, setLimit] = useState(PAGE);

  const clientsById = useMemo(() => new Map(data.clients.map((client) => [client.id, client])), [data.clients]);
  const surveysById = useMemo(() => new Map(data.surveys.map((survey) => [survey.id, survey])), [data.surveys]);
  const treatmentsById = useMemo(() => new Map(treatments.map((treatment) => [treatment.id, treatment])), [treatments]);
  const treatmentByResponse = useMemo(() => new Map(treatments.map((treatment) => [treatment.responseId, treatment])), [treatments]);
  const treatmentOf = (response: NpsResponse) => treatmentByResponse.get(response.id) ?? (response.treatmentId ? (treatmentsById.get(response.treatmentId) ?? null) : null);
  const waiting = (response: NpsResponse) => {
    const treatment = treatmentOf(response);
    return treatment ? treatment.status === "open" : groupOf(response.score) === "detractor";
  };

  const filtered = useMemo(() => {
    const term = slugify(search.trim(), 80);
    const since = period === "all" ? 0 : Date.parse(data.now) - Number(period) * DAY;
    return data.responses.filter((response) => {
      const client = clientsById.get(response.clientId);
      if (Date.parse(response.answeredAt) < since) return false;
      if (channels.length > 0 && !channels.includes(response.channel)) return false;
      if (service !== "all" && client?.project.service !== service) return false;
      if (term && !slugify(`${client?.contact.name} ${client?.contact.company} ${client?.project.name} ${response.comment}`, 600).includes(term)) return false;
      return true;
    });
  }, [data.responses, data.now, clientsById, search, period, channels, service]);

  const tests: Record<Cut, (response: NpsResponse) => boolean> = {
    all: () => true,
    waiting,
    detractor: (response) => groupOf(response.score) === "detractor",
    passive: (response) => groupOf(response.score) === "passive",
    promoter: (response) => groupOf(response.score) === "promoter",
    comment: (response) => response.comment.trim().length > 0,
  };
  const visible = filtered.filter(tests[cut]);
  const queue = visible.filter(waiting).toSorted((a, b) => a.answeredAt.localeCompare(b.answeredAt));
  const recent = visible.filter((response) => !waiting(response));
  const count = (key: Cut) => filtered.filter(tests[key]).length;

  const activeId = selected && data.responses.some((response) => response.id === selected) ? selected : !single ? ((queue[0] ?? recent[0])?.id ?? null) : null;
  const active = data.responses.find((response) => response.id === activeId) ?? null;
  const activeClient = active ? clientsById.get(active.clientId) : undefined;
  const activeSurvey = active ? surveysById.get(active.surveyId) : undefined;
  const history = active ? data.responses.filter((response) => response.clientId === active.clientId) : [];
  const open = active !== null && (!single || threadOpen);
  const panelOpen = (panelChoice ?? wide) && active !== null;
  const panel = usePresence(panelOpen);
  const rail = listClosed && active !== null;

  const select = (id: string) => {
    setSelected(id);
    setThreadOpen(true);
    window.history.replaceState(null, "", `${NPS_BASE}/respostas?id=${id}`);
  };

  const saveTreatment = async (treatment: Treatment) => {
    const previous = treatments.find((item) => item.id === treatment.id);
    setTreatments((list) => list.map((item) => (item.id === treatment.id ? treatment : item)));
    if (!previous) return;
    const result = await persistTreatment(previous, treatment);
    if (!result.ok) {
      setTreatments((list) => list.map((item) => (item.id === previous.id ? previous : item)));
      toast({ title: "Não deu para guardar", description: result.error, tone: "danger" });
    }
  };

  const filterCount = (cut !== "all" ? 1 : 0) + (period !== "90" ? 1 : 0) + channels.length + (service !== "all" ? 1 : 0);
  const filtering = filterCount > 0 || Boolean(search.trim()) || cut !== "all";
  const clear = () => {
    setPeriod("90");
    setChannels([]);
    setService("all");
    setSearch("");
    setCut("all");
  };

  const filterSections: DropdownSection[] = [
    ...(filterCount > 0 ? [{ id: "clear", items: [{ id: "clear", label: "Limpar filtros", icon: XIcon, onSelect: clear }] }] : []),
    /* Os recortes moram no menu de filtros (2026-12-06, a pedido: a fila de recortes acima da lista saiu). */
    {
      id: "cut",
      label: "Recorte",
      items: (
        [
          ["all", "Todas"],
          ["waiting", "Aguardando"],
          ["detractor", "Detratores"],
          ["passive", "Neutros"],
          ["promoter", "Promotores"],
          ["comment", "Com comentário"],
        ] as const
      ).map(([value, label]) => ({ id: `cut-${value}`, label, count: value === "all" ? undefined : count(value), selected: cut === value, keepOpen: true, onSelect: () => setCut(value) })),
    },
    { id: "period", label: "Respondida em", items: periods.map((value) => ({ id: `period-${value}`, label: periodLabels[value], selected: period === value, keepOpen: true, onSelect: () => setPeriod(value) })) },
    { id: "channel", label: "Canal", items: (Object.keys(channelLabels) as NpsChannel[]).map((value) => ({ kind: "toggle" as const, id: `channel-${value}`, label: channelLabels[value], checked: channels.includes(value), onChange: (on: boolean) => setChannels((list) => (on ? [...list, value] : list.filter((item) => item !== value))) })) },
    { id: "service", label: "Serviço", items: [{ value: "all" as const, label: "Todos os serviços" }, ...services.map((value) => ({ value, label: serviceLabels[value].label }))].map((option) => ({ id: `service-${option.value}`, label: option.label, selected: service === option.value, keepOpen: true, onSelect: () => setService(option.value) })) },
  ];

  const row = (response: NpsResponse, index: number) => {
    const client = clientsById.get(response.clientId);
    const name = client?.contact.name ?? "Cliente";
    const treatment = treatmentOf(response);
    const isWaiting = waiting(response);
    return (
      <li key={response.id} className={inbox.itemEnter} style={step(index)}>
        <button
          type="button"
          className={inbox.item}
          data-selected={response.id === activeId || undefined}
          data-unread={isWaiting || undefined}
          aria-current={response.id === activeId || undefined}
          aria-label={rail ? `${name}, nota ${response.score}` : undefined}
          title={rail ? name : undefined}
          onClick={() => select(response.id)}
        >
          <span className={inbox.itemAvatar}>
            <Avatar name={name} seed={response.clientId} size="sm" />
          </span>
          <span className={inbox.itemText}>
            <span className={inbox.itemRow}>
              <strong className={inbox.itemName}>
                <span>{name}</span>
              </strong>
              <time dateTime={response.answeredAt}>{timeAgo(response.answeredAt, data.now)}</time>
            </span>
            <span className={inbox.itemRow}>
              <span className={inbox.preview}>
                <span>{response.comment || `Nota ${response.score}, sem comentário`}</span>
              </span>
              <span className={inbox.itemFlags}>
                {isWaiting && <TimerIcon aria-label="Aguardando atendimento" className={styles.waitingIcon} />}
                {treatment && treatment.status !== "open" && treatmentIsOpen(treatment.status) && <UserIcon weight="fill" aria-label={`Atendimento: ${treatmentLabels[treatment.status].label}`} />}
                <ScoreBubble score={response.score} size="sm" />
              </span>
            </span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <div className={inbox.screen} data-open={open ? "" : undefined} data-panel={panelOpen || undefined} data-list={rail ? "closed" : undefined} data-list-motion={listMoved || undefined}>
      <aside className={inbox.list} aria-label="Respostas" data-rail={rail || undefined}>
        {rail && (
          <div className={inbox.railHead} aria-hidden="true">
            <TrayIcon />
          </div>
        )}
        <div className={inbox.listHead}>
          <div className={inbox.titleRow}>
            <Text as="h2" variant="title3" weight="semibold">
              Respostas
            </Text>
            <Tooltip content="Enviar pesquisa">
              <IconButton label="Enviar pesquisa" variant="outline" size="sm" radius="md" href={`${NPS_BASE}/envios`}>
                <PaperPlaneTiltIcon />
              </IconButton>
            </Tooltip>
          </div>
          <div className={inbox.searchRow}>
            <Input size="sm" type="search" value={search} placeholder="Buscar resposta" aria-label="Buscar cliente, projeto ou comentário" iconStart={<MagnifyingGlassIcon />} onChange={(event) => setSearch(event.target.value)} />
            <span className={inbox.filterButton}>
              <DropdownMenu label="Filtros" triggerLabel={filterCount > 0 ? `Filtros, ${filterCount} em vigor` : "Filtrar respostas"} sections={filterSections} icon={<SlidersHorizontalIcon />} size="sm" trigger={FILTER_TRIGGER} searchable={false} />
              {filterCount > 0 && (
                <Badge tone="accent" variant="solid" size="sm" shape="pill" className={inbox.filterCount} aria-hidden="true">
                  {filterCount}
                </Badge>
              )}
            </span>
          </div>
        </div>

        <div className={inbox.listBody}>
          {visible.length === 0 && (
            <p className={inbox.listEmpty}>
              {filtering ? "Nenhuma resposta com essa busca ou esses filtros." : "Nenhuma resposta ainda. Quando os clientes responderem, elas chegam aqui."}
              {filtering && (
                <button type="button" className={inbox.linkButton} onClick={clear}>
                  Limpar busca e filtros
                </button>
              )}
            </p>
          )}
          {queue.length > 0 && (
            <section aria-label="Aguardando atendimento">
              <h3 className={inbox.groupTitle}>
                Aguardando atendimento
                <Badge size="sm" shape="pill">
                  {queue.length}
                </Badge>
              </h3>
              <ul className={inbox.rows}>{queue.map((item, index) => row(item, index))}</ul>
            </section>
          )}
          {recent.length > 0 && (
            <section aria-label="Recentes">
              <h3 className={inbox.groupTitle} style={step(queue.length)}>
                Recentes
              </h3>
              <ul className={inbox.rows}>{recent.slice(0, limit).map((item, index) => row(item, queue.length + index))}</ul>
              {limit < recent.length && (
                <div className={styles.more}>
                  <Button variant="ghost" size="sm" onClick={() => setLimit((value) => value + PAGE)}>
                    Carregar mais
                  </Button>
                </div>
              )}
            </section>
          )}
        </div>
      </aside>

      {active ? (
        <ResponseThread
          key={active.id}
          response={active}
          client={activeClient}
          survey={activeSurvey}
          treatment={treatmentOf(active)}
          team={data.team}
          now={data.now}
          listClosed={listClosed}
          onToggleList={() => {
            setListMoved(true);
            setListClosed((value) => !value);
          }}
          onBack={() => setThreadOpen(false)}
          panelOpen={panelOpen}
          onTogglePanel={() => setPanelChoice(!panelOpen)}
          onStart={async () => {
            const result = await callAction(openTreatmentAction({ responseId: active.id }));
            if (!result.ok) return toast({ title: "Não deu para abrir a tratativa", description: result.error, tone: "danger" });
            toast({ title: "Atendimento iniciado", description: "A resposta já está na fila de tratativas.", tone: "success", feedback: false });
          }}
          onTreatment={saveTreatment}
        />
      ) : (
        <section className={inbox.thread} aria-label="Atendimento">
          <div className={inbox.threadEmpty}>
            <EmptyState icon={ChatsCircleIcon} size="sm" title="Selecione uma resposta" description="O atendimento e a ficha da resposta aparecem aqui. Escolha uma resposta na lista." />
          </div>
        </section>
      )}

      {active && panel.present && (
        <div className={inbox.panel} data-state={panel.state} onAnimationEnd={panel.onAnimationEnd}>
          <ResponseProfile
            key={active.id}
            response={active}
            client={activeClient}
            survey={activeSurvey}
            history={history}
            treatment={treatmentOf(active)}
            team={data.team}
            now={data.now}
            onTreatment={saveTreatment}
            onSelect={select}
            onClose={() => setPanelChoice(false)}
          />
        </div>
      )}
    </div>
  );
}
