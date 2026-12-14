# MaMaFacture (dépôt `izifacture`)

SaaS de facturation pour les commerces d'Afrique de l'Ouest francophone, en FCFA.
Next.js 16 (App Router) · React 19 · Supabase · Tailwind. En ligne sur
https://facture.barketechnologie.com (VPS Hostinger).

Le guide de travail complet est dans [`CLAUDE.md`](CLAUDE.md) ; le cahier des charges et l'état
détaillé dans [`docs/cahier-des-charges.md`](docs/cahier-des-charges.md).

## Commandes

```bash
npm run dev         # serveur de développement
npm test            # tests unitaires + vérification du design system (hors réseau)
npm run typecheck   # tsc --noEmit
npm run lint        # ESLint
npm run build       # build de production — arrêter `npm run dev` avant
npm run test:rls    # isolation entre boutiques, sur la VRAIE base (comptes jetables)
npm run test:db     # parité des calculs TypeScript ↔ PostgreSQL, sur la vraie base
npm run backup      # export de toutes les tables (tâche de nuit sur le serveur)
```

## Ce qui est vérifié

- **Tests unitaires** : logique métier (montants, TVA, statuts, numérotation, plans, rappels,
  pagination…) et dépôt en mémoire.
- **Isolation entre boutiques** (`test:rls`) : deux boutiques jetables sur la base réelle ; la
  seconde tente de lire, modifier, insérer et appeler les fonctions de la première. 35 contrôles.
- **Parité des calculs** (`test:db`) : les totaux enregistrés par le trigger PostgreSQL et ceux de
  `lib/tax.ts` concordent au franc près sur 19 cas piégeux.
- Les migrations de `supabase/migrations/` sont toutes appliquées sur la base hébergée et inscrites
  dans son registre (`CLAUDE.md`, « Appliquer une migration »).

## Règles non négociables du projet

1. **Aucun flottant sur un montant.** Tous les montants sont des entiers en unités mineures ; le franc
   CFA n'a pas de décimale, donc 1 unité = 1 franc. Tout passe par `lib/money.ts`.
2. **Le serveur recalcule toujours les totaux.** Les montants envoyés par le client sont ignorés —
   côté application (`lib/tax.ts`) comme côté base (trigger `compute_invoice_item_totals`).
3. **Un document émis est figé.** Correction par avoir uniquement. Garanti par
   `enforce_invoice_immutability` en base, pas seulement par l'interface.
4. **Le numéro est attribué à l'émission**, jamais à la création du brouillon : la séquence reste sans trou.
5. **`overdue` n'est jamais stocké**, il se dérive de `status` + `due_date`.
6. **L'autorisation ne vit pas dans le middleware.** Il ne fait que rafraîchir la session
   (cf. CVE-2025-29927). L'isolation entre organisations est assurée par la RLS Postgres.

## Structure

```
lib/money.ts  tax.ts  dates.ts  status.ts  numbering.ts   logique pure, 100% testée
lib/domain/types.ts  schemas.ts                           types + Zod (client ET serveur)
lib/data/repository.ts                                    interfaces
lib/data/mock/                                            implémentation en mémoire (étape 2)
lib/data/index.ts                                         point de bascule vers Supabase (étape 3)
supabase/migrations/                                      schéma, triggers, RLS, vues
tests/unit/                                               114 tests
```

Le pattern repository est ce qui permet à l'étape 3 de ne toucher **aucun composant d'interface** :
seul `lib/data/index.ts` change.
