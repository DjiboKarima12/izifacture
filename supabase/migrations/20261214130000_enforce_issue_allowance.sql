-- L'essai gratuit et son quota, tenus AUSSI par la base.
--
-- `assertCanIssue` (lib/actions/invoices.ts) bloquait l'émission après l'essai,
-- mais seulement dans la Server Action : `issue_invoice` restait appelable
-- directement avec la session de l'utilisateur, et l'essai terminé n'arrêtait
-- rien. Ce déclencheur rejoue la même règle au moment où un document quitte
-- l'état de brouillon, quel que soit le chemin emprunté.
--
-- DOIT RESTER SYNCHRONISÉ avec lib/plan.ts :
--   TRIAL_DAYS = 15, TRIAL_LAUNCH = 2026-11-09T00:00:00Z, FREE_MONTHLY_QUOTA = 5,
--   resolvePlan (premium = plan premium, statut actif, échéance absente ou future).
--
-- Comme dans l'application : l'avoir passe toujours ; le devis s'arrête avec
-- l'essai mais ne consomme pas le quota ; seules les factures sont comptées.

create or replace function public.enforce_issue_allowance()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_premium boolean;
  v_created timestamptz;
  v_used integer;
begin
  if old.status <> 'draft' or new.status = 'draft' or new.type = 'credit_note' then
    return new;
  end if;

  select coalesce(bool_or(
           s.plan = 'premium' and s.status = 'active'
           and (s.current_period_end is null or s.current_period_end > now())
         ), false)
    into v_premium
  from public.subscriptions s
  where s.org_id = new.org_id;

  if v_premium then
    return new;
  end if;

  select created_at into v_created from public.organizations where id = new.org_id;

  if v_created is null
     or now() >= greatest(v_created, timestamptz '2026-11-09 00:00:00+00') + interval '15 days'
  then
    raise exception 'Votre essai gratuit de 15 jours est terminé. Passez au premium pour continuer à émettre factures et devis.'
      using errcode = 'check_violation';
  end if;

  if new.type = 'quote' then
    return new;
  end if;

  select count(*) into v_used
  from public.invoices
  where org_id = new.org_id
    and type = 'invoice'
    and sent_at >= date_trunc('month', now())
    and id <> new.id;

  if v_used >= 5 then
    raise exception 'Vous avez émis % factures ce mois-ci, la limite de l''essai gratuit. Passez au premium pour en émettre sans limite.', v_used
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_issue_allowance() from public, anon, authenticated;

create trigger invoices_enforce_issue_allowance
  before update on public.invoices
  for each row execute function public.enforce_issue_allowance();
