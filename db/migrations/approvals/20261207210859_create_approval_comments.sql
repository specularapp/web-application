-- As sugestões do cliente numa aprovação (2026-12-07, a pedido: "abaixo fica sugestões que vai virando essa fila de
-- coisas"): cada uma é uma linha, presa à aprovação e, quando há, à versão que estava à vista. O cliente escreve pela
-- página pública, sem conta, então a escrita passa por uma função que confere a chave do link, como a da decisão; a
-- equipe lê pela própria RLS.

create table public.approval_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  approval_id uuid not null references public.approval_requests (id) on delete cascade,
  version_id uuid references public.approval_versions (id) on delete set null,
  author_name text check (author_name is null or char_length(btrim(author_name)) between 2 and 80),
  body text not null check (char_length(btrim(body)) between 2 and 2000),
  created_at timestamptz not null default now()
);

create index approval_comments_request_idx on public.approval_comments (approval_id, created_at desc);

alter table public.approval_comments enable row level security;

create policy approval_comments_select on public.approval_comments for select to authenticated using (public.is_member(organization_id));

create trigger approval_comments_request_same_organization before insert or update of approval_id, organization_id on public.approval_comments for each row execute function public.assert_same_organization('approval_requests', 'approval_id');
create trigger approval_comments_version_same_organization before insert or update of version_id, organization_id on public.approval_comments for each row execute function public.assert_same_organization('approval_versions', 'version_id');

create or replace function public.add_approval_comment(
  p_token_hash text,
  p_version_id uuid,
  p_body text,
  p_author_name text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_approval public.approval_requests%rowtype;
  v_comment_id uuid;
begin
  select * into v_approval from public.approval_requests
  where share_token_hash = p_token_hash and status not in ('closed', 'draft') and expires_at > now();
  if v_approval.id is null then raise exception 'Esta aprovação não está mais disponível'; end if;

  if p_version_id is not null and not exists (select 1 from public.approval_versions where id = p_version_id and approval_id = v_approval.id) then
    raise exception 'Versão inválida';
  end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 2 and 2000 then raise exception 'Escreva a sugestão'; end if;
  if p_author_name is not null and btrim(p_author_name) <> '' and char_length(btrim(p_author_name)) not between 2 and 80 then raise exception 'Informe um nome válido'; end if;

  insert into public.approval_comments (organization_id, approval_id, version_id, author_name, body)
  values (v_approval.organization_id, v_approval.id, p_version_id, nullif(btrim(coalesce(p_author_name, '')), ''), btrim(p_body))
  returning id into v_comment_id;

  return jsonb_build_object('id', v_comment_id, 'approvalId', v_approval.id, 'organizationId', v_approval.organization_id);
end;
$$;

revoke execute on function public.add_approval_comment(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.add_approval_comment(text, uuid, text, text) to service_role;

comment on table public.approval_comments is 'Sugestões do cliente numa aprovação, enviadas pela página pública.';
