-- Fermer les écritures « de l'intérieur ».
--
-- La RLS isole bien les boutiques entre elles (npm run test:rls). Mais un
-- membre LÉGITIME peut écrire directement dans la base avec sa propre session,
-- sans passer par les écrans — la clé `anon` est publique, et sa session aussi
-- dès qu'il ouvre les outils du navigateur. Vérifié sur la base hébergée le
-- 2026-12-14 :
--
--   1. un administrateur se nommait propriétaire, puis retirait le vrai
--      propriétaire : la boutique changeait de main ;
--   2. un administrateur créait une invitation au rôle « propriétaire » ;
--   3. un caissier marquait une facture payée sans encaissement, ou émettait
--      un document avec le numéro de son choix, hors séquence ;
--   4. un caissier ramenait un encaissement en espèces de 4 000 F à 1 F.
--
-- PRINCIPE : seules les écritures DIRECTES d'un utilisateur sont bornées. Les
-- fonctions de l'application (`issue_invoice`, `create_credit_note`…) sont
-- `security definer` et tournent sous leur propriétaire ; les déclencheurs qui
-- recalculent totaux et encaissements tournent à une profondeur > 1. Ni les
-- unes ni les autres ne sont concernées.

-- ---------------------------------------------------------------------------
-- 1 et 2. Le rôle de propriétaire ne se donne et ne se retire que par un
--         propriétaire.
-- ---------------------------------------------------------------------------

create or replace function public.guard_membership_roles()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_org uuid := coalesce(new.org_id, old.org_id);
begin
  if current_user not in ('authenticated', 'anon') then
    return coalesce(new, old);
  end if;

  -- Suppression de la boutique : les appartenances partent en cascade.
  if tg_op = 'DELETE' and not exists (select 1 from public.organizations where id = v_org) then
    return old;
  end if;

  if tg_op = 'UPDATE' and new.org_id is distinct from old.org_id then
    raise exception 'Une appartenance ne change pas de boutique.'
      using errcode = 'insufficient_privilege';
  end if;

  if ((tg_op in ('INSERT', 'UPDATE') and new.role = 'owner')
      or (tg_op in ('UPDATE', 'DELETE') and old.role = 'owner'))
     and not public.auth_has_role(v_org, array['owner']::public.member_role[])
  then
    raise exception 'Seul un propriétaire peut nommer ou retirer un propriétaire.'
      using errcode = 'insufficient_privilege';
  end if;

  return coalesce(new, old);
end;
$$;

create trigger memberships_guard_roles
  before insert or update or delete on public.memberships
  for each row execute function public.guard_membership_roles();

-- Une invitation ne fait jamais entrer un propriétaire : `accept_invitation`
-- est `security definer`, le contrôle ci-dessus ne la verrait pas.
alter table public.invitations
  add constraint invitations_not_owner check (role <> 'owner');

-- ---------------------------------------------------------------------------
-- 3. Une facture ne s'émet que par `issue_invoice`, ne se paie que par un
--    encaissement, et ne change de statut à la main que pour être annulée.
-- ---------------------------------------------------------------------------

create or replace function public.guard_invoice_direct_writes()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if pg_trigger_depth() > 1 or current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status <> 'draft' or new.number is not null or new.snapshot is not null
       or new.amount_paid <> 0 or new.paid_at is not null or new.sent_at is not null
       or new.subtotal <> 0 or new.discount_total <> 0 or new.tax_total <> 0 or new.total <> 0
    then
      raise exception 'Un document se crée en brouillon ; il est émis par MaMaFacture.'
        using errcode = 'insufficient_privilege';
    end if;
    new.created_by := auth.uid();
    return new;
  end if;

  if new.org_id is distinct from old.org_id
     or new.number is distinct from old.number
     or new.snapshot is distinct from old.snapshot
     or new.public_token is distinct from old.public_token
     or new.parent_invoice_id is distinct from old.parent_invoice_id
     or new.amount_paid is distinct from old.amount_paid
     or new.paid_at is distinct from old.paid_at
     or new.sent_at is distinct from old.sent_at
     or new.subtotal is distinct from old.subtotal
     or new.discount_total is distinct from old.discount_total
     or new.tax_total is distinct from old.tax_total
     or new.total is distinct from old.total
     or new.created_by is distinct from old.created_by
  then
    raise exception 'Ce champ est tenu par MaMaFacture et ne se modifie pas à la main.'
      using errcode = 'insufficient_privilege';
  end if;

  if new.status is distinct from old.status
     and not (new.status = 'cancelled' and old.status in ('draft', 'sent', 'partially_paid'))
  then
    raise exception 'Seule l''annulation se fait à la main ; le paiement passe par un encaissement.'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;

create trigger invoices_guard_direct_writes
  before insert or update on public.invoices
  for each row execute function public.guard_invoice_direct_writes();

-- ---------------------------------------------------------------------------
-- 4. Un encaissement saisi ne se modifie plus : il se supprime (administrateur)
--    et se ressaisit. L'application n'a jamais modifié un encaissement.
-- ---------------------------------------------------------------------------

drop policy if exists "payments_update_org" on public.payments;

create or replace function public.stamp_payment_author()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.created_by := auth.uid();
  end if;
  return new;
end;
$$;

create trigger payments_stamp_author
  before insert on public.payments
  for each row execute function public.stamp_payment_author();

revoke execute on function public.guard_membership_roles() from public, anon, authenticated;
revoke execute on function public.guard_invoice_direct_writes() from public, anon, authenticated;
revoke execute on function public.stamp_payment_author() from public, anon, authenticated;
