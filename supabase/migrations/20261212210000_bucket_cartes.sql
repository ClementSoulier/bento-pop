-- ============================================================
-- Le bucket privé des cartes à code
-- ============================================================
--
-- Chantier 46, lot 5. Cf. `docs/UX-46-EVENEMENTS.md`, §6.1 et E2.
-- Base visée : le Supabase du site (auto-hébergé, supabase.bento-pop.com),
-- pas celui de l'app. Rejouable.
--
-- La base de l'app ne garde que l'empreinte du code d'une carte. Les codes
-- en clair, qu'il faut pour imprimer puis réimprimer, vivent ici, à part :
-- un fichier JSON par lot, `<vignette>.json`.
--
-- **Privé, et sans aucune règle** : `storage.objects` a la RLS allumée,
-- donc ni l'adresse publique, ni un visiteur, ni même la session d'un admin
-- ne lit ces fichiers. Seul le serveur du back-office les ouvre, avec sa clé
-- de service, après `requireAdmin()`, et chaque ouverture va au journal.
--
-- Aucune donnée écrite hors du catalogue des buckets.

insert into storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
values ('vignette-cards', 'vignette-cards', false, array['application/json'], 1048576)
on conflict (id) do update
set public = false,
    allowed_mime_types = excluded.allowed_mime_types,
    file_size_limit = excluded.file_size_limit;
