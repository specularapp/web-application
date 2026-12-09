-- A ficha do contato e as respostas rápidas da caixa de entrada no banco (2026-12-09). A ficha (etapa, etiquetas,
-- e-mail, empresa, cargo, cidade) só valia na tela; as respostas rápidas eram uma lista fixa de exemplo. Agora a ficha
-- vive na conversa e as respostas rápidas são da equipe, com atalho único.

alter table public.inbox_conversations
  add column contact_stage text not null default 'novo' check (contact_stage in ('novo', 'conversa', 'proposta', 'negociacao', 'fechado')),
  add column contact_tags text[] not null default '{}' check (public.text_array_ok(contact_tags, 20, 40)),
  add column contact_email text check (public.text_len_ok(contact_email, 3, 254)),
  add column contact_company text check (public.text_len_ok(contact_company, 1, 160)),
  add column contact_role text check (public.text_len_ok(contact_role, 1, 120)),
  add column contact_city text check (public.text_len_ok(contact_city, 1, 120));

create table public.inbox_quick_replies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  shortcut text not null check (shortcut ~ '^[a-z0-9-]{1,30}$'),
  title text not null check (char_length(title) between 1 and 60),
  text text not null check (char_length(text) between 1 and 1000),
  position integer not null default 0,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, shortcut)
);

create index inbox_quick_replies_organization_idx on public.inbox_quick_replies (organization_id, position);

alter table public.inbox_quick_replies enable row level security;

create policy inbox_quick_replies_select on public.inbox_quick_replies for select to authenticated using (public.is_member(organization_id));
create policy inbox_quick_replies_insert on public.inbox_quick_replies for insert to authenticated with check (public.can_write(organization_id));
create policy inbox_quick_replies_update on public.inbox_quick_replies for update to authenticated using (public.can_write(organization_id)) with check (public.can_write(organization_id));
create policy inbox_quick_replies_delete on public.inbox_quick_replies for delete to authenticated using (public.can_write(organization_id));

create trigger inbox_quick_replies_set_updated_at before update on public.inbox_quick_replies for each row execute function public.set_updated_at();
