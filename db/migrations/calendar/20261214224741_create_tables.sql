-- Agenda: o que cada pessoa e a equipe têm marcado, hora a hora. O compromisso pertence ao dia em que começa,
-- e a duração em minutos é o que o desenha na linha do tempo. A conferência (checklist) mora na própria linha,
-- em jsonb, porque é uma lista curta que só existe com o compromisso e sempre é lida e gravada inteira.

create type public.calendar_event_kind as enum ('meeting', 'call', 'visit', 'delivery', 'task', 'reminder');
create type public.calendar_event_status as enum ('scheduled', 'done', 'canceled');

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 120),
  kind public.calendar_event_kind not null default 'meeting',
  status public.calendar_event_status not null default 'scheduled',
  client_id uuid references public.clients (id) on delete set null,
  owner_id uuid references auth.users (id) on delete set null,
  starts_at timestamptz not null,
  duration_minutes integer not null check (duration_minutes between 5 and 720),
  location text not null default '' check (char_length(location) <= 160),
  notes text not null default '' check (char_length(notes) <= 2000),
  checklist jsonb not null default '[]'::jsonb,
  closed_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint calendar_events_checklist_list check (jsonb_typeof(checklist) = 'array'),
  constraint calendar_events_checklist_size check (jsonb_typeof(checklist) <> 'array' or jsonb_array_length(checklist) <= 30),
  constraint calendar_events_closed_pair check ((status = 'scheduled') = (closed_at is null))
);

create index calendar_events_organization_start_idx on public.calendar_events (organization_id, starts_at);
create index calendar_events_owner_idx on public.calendar_events (owner_id, starts_at);
create index calendar_events_client_idx on public.calendar_events (client_id);

create table public.calendar_event_people (
  event_id uuid not null references public.calendar_events (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create index calendar_event_people_user_idx on public.calendar_event_people (user_id);

alter table public.calendar_events enable row level security;
alter table public.calendar_event_people enable row level security;

create policy calendar_events_select on public.calendar_events
  for select to authenticated using (public.is_member(organization_id));
create policy calendar_events_insert on public.calendar_events
  for insert to authenticated with check (public.can_write(organization_id));
create policy calendar_events_update on public.calendar_events
  for update to authenticated using (public.can_write(organization_id)) with check (public.can_write(organization_id));
create policy calendar_events_delete on public.calendar_events
  for delete to authenticated using (public.can_write(organization_id));

create policy calendar_event_people_select on public.calendar_event_people
  for select to authenticated using (public.is_member(organization_id));
create policy calendar_event_people_write on public.calendar_event_people
  for all to authenticated using (public.can_write(organization_id)) with check (public.can_write(organization_id));

-- Quem responde e quem está envolvido precisa ser da equipe do compromisso: a RLS olha a linha, e a linha
-- sozinha não diz se a pessoa citada pertence àquela organização.
create or replace function public.assert_calendar_person_in_organization()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (to_jsonb(new) ->> tg_argv[0])::uuid;
begin
  if v_user is null then
    return new;
  end if;

  if not exists (
    select 1 from public.organization_members m
    where m.organization_id = new.organization_id and m.user_id = v_user
  ) then
    raise exception 'Só quem é da equipe pode participar de um compromisso.' using errcode = '23514';
  end if;

  return new;
end;
$$;

-- Troca a lista de envolvidos de uma vez, na mesma transação: apagar e inserir em duas chamadas deixaria o
-- compromisso sem ninguém se a segunda falhasse. Roda com a sessão de quem chama, então a RLS decide.
create or replace function public.set_calendar_event_people(p_event_id uuid, p_user_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_organization uuid;
  v_people uuid[] := coalesce(p_user_ids, '{}'::uuid[]);
begin
  select organization_id into v_organization from public.calendar_events where id = p_event_id;
  if v_organization is null then
    raise exception 'Compromisso não encontrado.' using errcode = 'P0002';
  end if;

  if coalesce(array_length(v_people, 1), 0) > 30 then
    raise exception 'Um compromisso aceita até 30 pessoas.' using errcode = '23514';
  end if;

  delete from public.calendar_event_people
  where event_id = p_event_id and not (user_id = any (v_people));

  insert into public.calendar_event_people (event_id, user_id, organization_id)
  select p_event_id, person, v_organization
  from unnest(v_people) as person
  on conflict (event_id, user_id) do nothing;
end;
$$;

create trigger calendar_events_client_same_organization
  before insert or update of client_id, organization_id on public.calendar_events
  for each row execute function public.assert_same_organization('clients', 'client_id');
create trigger calendar_event_people_event_same_organization
  before insert or update of event_id, organization_id on public.calendar_event_people
  for each row execute function public.assert_same_organization('calendar_events', 'event_id');

create trigger calendar_events_owner_in_organization
  before insert or update of owner_id, organization_id on public.calendar_events
  for each row execute function public.assert_calendar_person_in_organization('owner_id');
create trigger calendar_event_people_in_organization
  before insert or update of user_id, organization_id on public.calendar_event_people
  for each row execute function public.assert_calendar_person_in_organization('user_id');

create trigger calendar_events_set_updated_at
  before update on public.calendar_events
  for each row execute function public.set_updated_at();

revoke execute on function public.assert_calendar_person_in_organization() from public, anon;
revoke execute on function public.set_calendar_event_people(uuid, uuid[]) from public, anon;
grant execute on function public.set_calendar_event_people(uuid, uuid[]) to authenticated, service_role;

comment on table public.calendar_events is 'Compromissos da agenda da equipe: reuniões, ligações, visitas, entregas, tarefas e lembretes, com cliente, responsável, duração e conferência.';
comment on table public.calendar_event_people is 'Quem da equipe está envolvido em cada compromisso da agenda.';
