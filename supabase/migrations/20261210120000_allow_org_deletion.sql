-- Permettre la suppression d'une organisation entière.
--
-- `protect_last_owner` refusait de retirer le dernier propriétaire — à raison
-- tant que la boutique continue d'exister. Mais quand c'est l'ORGANISATION
-- qui est supprimée, la cascade retire aussi ses appartenances, le trigger
-- voyait partir le dernier propriétaire, et toute la suppression échouait.
-- Conséquence : ni fermeture de compte (promise par la politique de
-- confidentialité), ni suppression d'une boutique de test.
--
-- Une cascade s'exécute APRÈS la suppression de la ligne parente : la boutique
-- n'est donc plus visible quand le trigger se déclenche. C'est ce qui permet
-- de distinguer « on supprime la boutique » de « on retire son propriétaire ».
--
-- Corrige au passage la mise à jour : l'ancienne version renvoyait `old` dans
-- un trigger BEFORE UPDATE, ce qui annulait en silence toute modification
-- d'une appartenance. Aucun écran ne modifie un rôle aujourd'hui ; le jour où
-- l'un le fera, la modification sera bien écrite.

create or replace function public.protect_last_owner()
returns trigger
language plpgsql
as $$
begin
  -- Boutique en cours de suppression : ses membres partent avec elle.
  if not exists (select 1 from public.organizations where id = old.org_id) then
    return old;
  end if;

  -- Une mise à jour qui garde le rôle de propriétaire ne retire personne.
  if tg_op = 'UPDATE' and new.role = 'owner' then
    return new;
  end if;

  if old.role = 'owner' and not exists (
    select 1 from public.memberships
    where org_id = old.org_id and role = 'owner' and id <> old.id
  ) then
    raise exception 'Une organisation doit conserver au moins un propriétaire.'
      using errcode = 'restrict_violation';
  end if;

  -- Sur une mise à jour, c'est la nouvelle ligne qui doit être écrite.
  if tg_op = 'UPDATE' then
    return new;
  end if;
  return old;
end;
$$;
