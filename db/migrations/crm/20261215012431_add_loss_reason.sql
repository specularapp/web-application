-- O motivo da perda (2026-12-14, a pedido: "sempre que eu for movimentar para essa etapa, eu coloco uma
-- justificativa"). Ao levar uma oportunidade para uma etapa de perda (Perdido, Desqualificado ou outra criada como
-- perda), quem move escolhe um motivo da lista e, se quiser, escreve o detalhe; "outro" pede o texto. O código fica
-- em `lost_reason` e a lista é a de `src/features/crm/loss.ts`: as duas andam juntas. Quem exige o motivo na
-- mudança de etapa é o serviço, porque as perdidas de antes não têm motivo e continuam valendo.

alter table public.opportunities
  add column lost_reason text,
  add column lost_note text;

alter table public.opportunities
  add constraint opportunities_lost_reason_check check (
    lost_reason is null or lost_reason in (
      'price', 'budget', 'timing', 'competitor', 'other_system', 'no_response', 'deadline', 'payment',
      'financing', 'gave_up', 'not_decider', 'out_of_area', 'no_fit', 'researching', 'invalid_contact', 'other'
    )
  ),
  add constraint opportunities_lost_note_check check (lost_note is null or char_length(lost_note) <= 500),
  add constraint opportunities_lost_other_check check (
    lost_reason is distinct from 'other' or char_length(btrim(coalesce(lost_note, ''))) >= 3
  );

-- Reabrir a oportunidade (voltar para uma etapa aberta ou ganhar) apaga o motivo: ele descreve a perda atual, e
-- uma venda reaberta que perder de novo pede um motivo novo.
create function public.clear_opportunity_loss() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.crm_stage_kind(new.stage) <> 'lost' then
    new.lost_reason := null;
    new.lost_note := null;
  end if;
  return new;
end;
$$;

create trigger opportunities_clear_loss
  before insert or update of stage, lost_reason, lost_note on public.opportunities
  for each row execute function public.clear_opportunity_loss();
