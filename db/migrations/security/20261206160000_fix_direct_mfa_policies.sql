-- Correção das policies de domínios, chaves de API e webhooks (2026-12-06, a pedido: "não estou conseguindo
-- adicionar um domínio personalizado, ele fica dizendo que não tenho permissão"). As três foram criadas em
-- 2026-10-29 chamando `mfa_satisfied()` direto, o mesmo engano que a de contas teve e que
-- `finance/20261027131000_fix_accounts_policies.sql` corrigiu: a função lê `auth.mfa_factors` com a permissão de
-- quem consulta, e para quem entra sem o segundo fator confirmado o banco responde "permission denied" (42501), que
-- a tela traduz como "Você não tem permissão para isso nesta equipe". O fator duplo passa a entrar por `can_write`,
-- que roda como dono da função. E a escrita vira insert, update e delete, porque `for all` valia também na leitura:
-- com chaves e webhooks, até abrir a lista dava o mesmo erro.

-- ---------- Domínios do portfólio ----------

drop policy organization_domains_write on public.organization_domains;

create policy organization_domains_insert on public.organization_domains
  for insert to authenticated
  with check (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));
create policy organization_domains_update on public.organization_domains
  for update to authenticated
  using (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]))
  with check (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));
create policy organization_domains_delete on public.organization_domains
  for delete to authenticated
  using (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));

-- ---------- Chaves de API ----------

drop policy api_keys_write on public.api_keys;

create policy api_keys_insert on public.api_keys
  for insert to authenticated
  with check (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));
create policy api_keys_update on public.api_keys
  for update to authenticated
  using (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]))
  with check (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));
create policy api_keys_delete on public.api_keys
  for delete to authenticated
  using (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));

-- ---------- Webhooks ----------

drop policy webhook_endpoints_write on public.webhook_endpoints;

create policy webhook_endpoints_insert on public.webhook_endpoints
  for insert to authenticated
  with check (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));
create policy webhook_endpoints_update on public.webhook_endpoints
  for update to authenticated
  using (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]))
  with check (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));
create policy webhook_endpoints_delete on public.webhook_endpoints
  for delete to authenticated
  using (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));

drop policy webhook_deliveries_write on public.webhook_deliveries;

create policy webhook_deliveries_insert on public.webhook_deliveries
  for insert to authenticated
  with check (
    public.can_write(organization_id)
    and public.has_role(organization_id, array['owner', 'admin']::public.member_role[])
    and exists (select 1 from public.webhook_endpoints e where e.id = endpoint_id and e.organization_id = webhook_deliveries.organization_id)
  );
create policy webhook_deliveries_update on public.webhook_deliveries
  for update to authenticated
  using (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]))
  with check (
    public.can_write(organization_id)
    and public.has_role(organization_id, array['owner', 'admin']::public.member_role[])
    and exists (select 1 from public.webhook_endpoints e where e.id = endpoint_id and e.organization_id = webhook_deliveries.organization_id)
  );
create policy webhook_deliveries_delete on public.webhook_deliveries
  for delete to authenticated
  using (public.can_write(organization_id) and public.has_role(organization_id, array['owner', 'admin']::public.member_role[]));
