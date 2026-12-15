-- Os responsáveis da conversa (2026-12-14, a pedido: "toda conversa terá o vendedor responsável, que é o do header, e
-- dentro da ficha o desenvolvedor responsável, podendo selecionar mais de um"). O vendedor continua em `assignee_id`;
-- os desenvolvedores ficam aqui, até 20, todos da equipe da conversa.

alter table public.inbox_conversations
  add column developer_ids uuid[] not null default '{}'::uuid[];

alter table public.inbox_conversations
  add constraint inbox_conversations_developer_ids_check check (cardinality(developer_ids) <= 20);

create or replace function public.assert_inbox_developers()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from unnest(new.developer_ids) as developer(id)
    where not exists (
      select 1 from public.organization_members m
      where m.organization_id = new.organization_id and m.user_id = developer.id
    )
  ) then
    raise exception 'Os desenvolvedores precisam ser da equipe';
  end if;
  return new;
end;
$$;

revoke execute on function public.assert_inbox_developers() from public, anon, authenticated;

create trigger inbox_conversations_developers
  before insert or update of developer_ids, organization_id on public.inbox_conversations
  for each row execute function public.assert_inbox_developers();
