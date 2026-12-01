-- Pseudos de l'équipe réservés (01/12/2026).
--
-- Base : projet mobile « My Bento Pop » (ggjgktbcqumfxrixcdyx), pas la base
-- de la landing. Rejouable.
--
-- Personne ne peut plus prendre ces pseudos, en correspondance exacte.
-- `admin`, `moderateur`, `support`, `staff` et `bentopop` le sont déjà depuis
-- mai 2026 (20260511130000 et 20260512100000). Un compte qui en porte
-- déjà un le garde : `users_pseudo_block_check` ne joue qu'à l'écriture du
-- pseudo. Compatible avec la 1.1 et la 0.1.0, qui affichent le refus comme
-- pour tout pseudo interdit.

insert into public.blocked_pseudo_patterns (pattern, label) values
  ('^(dark[._]?)?hifus$', 'équipe : Dark Hifus'),
  ('^keremasan$', 'équipe : Keremasan'),
  ('^thodalf$', 'équipe : Thodalf'),
  ('^elda$', 'équipe : Elda'),
  ('^rob$', 'équipe : Rob'),
  ('^popy$', 'équipe : Popy'),
  ('^moderation$', 'usurpation-mod')
on conflict (pattern) do nothing;
