-- A vitrine passa a mostrar o cliente, a faixa de valor e o prazo de cada projeto público (2026-12-06, a pedido: o
-- cartão da vitrine "idêntico à referência", que traz o cliente no alto, o valor e a data de entrega; confirmado pelo
-- usuário depois do aviso de que esses dados ficam à vista de quem abrir o link).
--
-- Até aqui a função escondia de propósito cliente, valor e prazo. Só os projetos marcados como públicos entram, como
-- antes; do cliente sai o nome e a empresa, nunca contato. A função continua só para a chave secreta.

create or replace function public.public_portfolio(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'team', jsonb_build_object(
      'name', o.name,
      'slug', o.slug,
      'logoUrl', o.logo_url,
      'bannerUrl', o.banner_url,
      'website', o.website,
      'industry', o.industry
    ),
    'projects', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', p.id,
            'name', p.name,
            'description', p.description,
            'url', p.url,
            'coverUrl', p.cover_url,
            'logoUrl', p.logo_url,
            'tags', p.tags,
            'tools', p.tools,
            'hue', p.hue,
            'startedAt', p.started_at,
            'status', p.status,
            'budgetMin', p.budget_min,
            'budgetMax', p.budget_max,
            'dueAt', p.due_at,
            'client',
              case
                when c.id is null then null
                else jsonb_build_object('name', c.name, 'company', c.company, 'logoUrl', coalesce(c.company_logo_url, c.avatar_url))
              end
          )
          order by p.started_at desc
        )
        from public.projects p
        left join public.clients c on c.id = p.client_id
        where p.organization_id = o.id and p.is_public = true
      ),
      '[]'::jsonb
    )
  )
  from public.organizations o
  where o.archived_at is null
    and (
      o.slug = p_slug
      or exists (
        select 1
        from public.organization_domains d
        where d.organization_id = o.id and d.domain = p_slug and d.verified_at is not null
      )
    )
  limit 1;
$$;

revoke execute on function public.public_portfolio(text) from public, anon, authenticated;
grant execute on function public.public_portfolio(text) to service_role;
