-- Varredura de 2026-12-09: o que o verificador do Supabase e a leitura das funções acharam.

-- 1. Índices nas chaves estrangeiras que a aplicação consulta ou que pesam ao apagar o registro pai.
--    As colunas de autoria (created_by, actor_id) e as organization_id das tabelas filhas ficam de fora:
--    ninguém filtra por elas e apagar pessoa ou equipe é raro.
create index if not exists charges_contract_idx on public.charges (contract_id) where contract_id is not null;
create index if not exists charges_project_idx on public.charges (project_id) where project_id is not null;
create index if not exists charges_account_idx on public.charges (account_id) where account_id is not null;
create index if not exists charge_installments_transaction_idx on public.charge_installments (transaction_id) where transaction_id is not null;
create index if not exists opportunities_quote_idx on public.opportunities (quote_id) where quote_id is not null;
create index if not exists approval_requests_client_idx on public.approval_requests (client_id) where client_id is not null;
create index if not exists approval_requests_task_idx on public.approval_requests (task_id) where task_id is not null;
create index if not exists approval_comments_version_idx on public.approval_comments (version_id);
create index if not exists client_feedback_client_idx on public.client_feedback (client_id);
create index if not exists intake_forms_client_idx on public.intake_forms (client_id) where client_id is not null;
create index if not exists intake_form_submissions_project_idx on public.intake_form_submissions (project_id) where project_id is not null;
create index if not exists contract_signature_fields_party_idx on public.contract_signature_fields (party_id);
create index if not exists crm_folders_parent_idx on public.crm_folders (parent_id) where parent_id is not null;
create index if not exists project_folders_parent_idx on public.project_folders (parent_id) where parent_id is not null;
create index if not exists task_access_project_idx on public.task_access (project_id) where project_id is not null;
create index if not exists task_access_folder_idx on public.task_access (folder_id) where folder_id is not null;
create index if not exists task_attachments_event_idx on public.task_attachments (event_id) where event_id is not null;
create index if not exists tasks_stage_idx on public.tasks (stage_id) where stage_id is not null;
create index if not exists inbox_conversations_assignee_idx on public.inbox_conversations (assignee_id) where assignee_id is not null;
create index if not exists inbox_messages_reply_idx on public.inbox_messages (reply_to_id) where reply_to_id is not null;
create index if not exists profiles_current_organization_idx on public.profiles (current_organization_id) where current_organization_id is not null;
create index if not exists webhook_deliveries_redelivery_idx on public.webhook_deliveries (redelivery_of) where redelivery_of is not null;
create index if not exists finance_receipts_account_idx on public.finance_receipts (account_id);
create index if not exists finance_receipts_transaction_idx on public.finance_receipts (transaction_id) where transaction_id is not null;
create index if not exists finance_transfers_from_idx on public.finance_transfers (from_account_id);
create index if not exists finance_transfers_to_idx on public.finance_transfers (to_account_id);
create index if not exists sales_credit_notes_client_idx on public.sales_credit_notes (client_id);
create index if not exists sales_credit_note_lines_invoice_line_idx on public.sales_credit_note_lines (invoice_line_id);
create index if not exists sales_invoice_lines_item_idx on public.sales_invoice_lines (catalog_item_id) where catalog_item_id is not null;
create index if not exists client_credits_credit_note_idx on public.client_credits (credit_note_id) where credit_note_id is not null;
create index if not exists stock_movements_delivery_idx on public.stock_movements (delivery_id) where delivery_id is not null;
create index if not exists stock_movements_invoice_idx on public.stock_movements (invoice_id) where invoice_id is not null;
create index if not exists stock_movements_credit_note_idx on public.stock_movements (credit_note_id) where credit_note_id is not null;
create index if not exists whatsapp_broadcasts_segment_idx on public.whatsapp_broadcasts (segment_id) where segment_id is not null;
create index if not exists whatsapp_broadcasts_template_idx on public.whatsapp_broadcasts (template_id) where template_id is not null;
create index if not exists whatsapp_broadcast_recipients_client_idx on public.whatsapp_broadcast_recipients (client_id) where client_id is not null;

-- Os dois de criação que o contador do menu recriou com outro nome: o original já cobre.
drop index if exists public.charges_org_created_idx;
drop index if exists public.contracts_org_created_idx;

-- 2. A política de escrita "for all" também vale para leitura, e o Postgres avaliava as duas em cada linha lida.
--    A de leitura de cada uma dessas tabelas já cobre tudo que a de escrita liberava (can_write implica is_member,
--    can_write_task implica task_visible), então trocar por inserir, alterar e excluir não muda quem vê o quê.
do $$
declare
  v_policy record;
begin
  for v_policy in
    select tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public' and cmd = 'ALL' and policyname = tablename || '_write'
      and roles = '{authenticated}'
  loop
    execute format('drop policy %I on public.%I', v_policy.policyname, v_policy.tablename);
    execute format('drop policy if exists %I on public.%I', v_policy.tablename || '_insert', v_policy.tablename);
    execute format('drop policy if exists %I on public.%I', v_policy.tablename || '_update', v_policy.tablename);
    execute format('drop policy if exists %I on public.%I', v_policy.tablename || '_delete', v_policy.tablename);
    execute format('create policy %I on public.%I for insert to authenticated with check (%s)',
      v_policy.tablename || '_insert', v_policy.tablename, coalesce(v_policy.with_check, v_policy.qual));
    execute format('create policy %I on public.%I for update to authenticated using (%s) with check (%s)',
      v_policy.tablename || '_update', v_policy.tablename, v_policy.qual, coalesce(v_policy.with_check, v_policy.qual));
    execute format('create policy %I on public.%I for delete to authenticated using (%s)',
      v_policy.tablename || '_delete', v_policy.tablename, v_policy.qual);
  end loop;
end;
$$;

-- 3. Funções que ninguém de fora precisa chamar.
--    next_reference só roda pelo gatilho set_reference, que é definer; aberta a authenticated, qualquer pessoa
--    logada gastava a numeração (e criava contadores) de uma equipe que não é a dela.
revoke execute on function public.next_reference(uuid, text, text) from public, anon, authenticated;
--    can_write responde falso sem sessão e release_current_org é gatilho: anon não tem o que fazer com elas.
revoke execute on function public.can_write(uuid) from public, anon;
revoke execute on function public.release_current_org() from public, anon;
grant execute on function public.can_write(uuid) to authenticated, service_role;
grant execute on function public.release_current_org() to authenticated, service_role;
