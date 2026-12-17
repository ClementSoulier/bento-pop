import 'server-only';
import * as z from 'zod4';
import { deleteEvent, saveEvent } from '@/app/(protected)/events/actions';
import type { EventRow } from '@/app/(protected)/events/EventsClient';
import { loadEvents } from '@/app/(protected)/events/load';
import { createServerClient } from '@/lib/supabase/server';
import { count, day, list, patch, quoted, yesNo } from '../format';
import { ToolError, defineTool, must, type ToolDef } from '../tool';
import type { Deletion } from './deletions';
import { id, needOne } from './input';
import { changes, loaded, sitePage, webUrl } from './site-common';

/** L'agenda des salons de bento-pop.com. */

const STATUSES = { a_venir: 'soon', en_direct: 'live', termine: 'done' } as const;
const STATUS_LABELS = { soon: 'à venir', live: 'en direct', done: 'terminé' };

async function eventOf(eventId: string): Promise<EventRow> {
  const event = loaded(await loadEvents()).events.find((e) => e.id === eventId);
  if (!event) throw new ToolError(`Date d’agenda introuvable : ${eventId}`);
  return event;
}

const agendaSite = defineTool({
  name: 'agenda_site',
  title: 'Voir l’agenda du site',
  description:
    'Les salons et événements affichés dans l’agenda de bento-pop.com, dans l’ordre du site.',
  level: 'read',
  input: z.strictObject({}),
  async run() {
    const { events } = loaded(await loadEvents());
    return `${count(events.length, 'date')}, sur ${sitePage('/#agenda')}\n${list(
      events,
      (e) =>
        [
          day(e.date),
          quoted(e.title),
          e.place,
          e.stand,
          STATUS_LABELS[e.status],
          e.replay_url && `replay ${e.replay_url}`,
          e.shop_pickup && 'retrait boutique',
          `ordre ${e.display_order}`,
          e.id,
        ]
          .filter(Boolean)
          .join(' | '),
      { max: 200 },
    )}`;
  },
});

const enregistrerDateAgenda = defineTool({
  name: 'enregistrer_date_agenda',
  title: 'Ajouter ou modifier une date de l’agenda du site',
  description:
    'Ajoute un salon à l’agenda de bento-pop.com, ou change les champs donnés si id est fourni. Visible sur le site aussitôt.',
  level: 'write',
  input: z.strictObject({
    id: id('de la date à modifier').optional(),
    titre: z.string().trim().min(1).max(200).optional(),
    date: z.iso
      .date()
      .optional()
      .describe('Jour, 2026-07-03. Le premier d’un salon qui en dure plusieurs'),
    lieu: z.string().trim().min(1).max(200).optional(),
    stand: z.string().trim().max(200).optional(),
    statut: z
      .enum(Object.keys(STATUSES) as [keyof typeof STATUSES, ...(keyof typeof STATUSES)[]])
      .optional()
      .describe('a_venir par défaut'),
    replay: webUrl.optional().describe('Adresse du replay, affichée une fois terminé'),
    ordre: z
      .number()
      .int()
      .min(0)
      .max(9999)
      .optional()
      .describe('Place dans la liste, 0 en premier (par défaut)'),
    retrait_boutique: z
      .boolean()
      .optional()
      .describe('Proposer dans le panier de la boutique le retrait des commandes sur ce salon'),
  }),
  covers: ['events/actions.ts#saveEvent'],
  async run({ id: eventId, titre, date, lieu, stand, statut, replay, ordre, retrait_boutique }) {
    const given = {
      title: titre,
      date,
      place: lieu,
      stand,
      status: statut && STATUSES[statut],
      replay_url: replay,
      display_order: ordre,
      shop_pickup: retrait_boutique,
    };
    if (!eventId) {
      if (!titre || !date || !lieu)
        throw new ToolError('Une nouvelle date demande au moins titre, date et lieu.');
      const res = must(
        await saveEvent({
          ...given,
          title: titre,
          date,
          place: lieu,
          status: given.status ?? 'soon',
        }),
      );
      return {
        text: `Ajouté à l’agenda du site : ${quoted(titre)}, ${day(date)}, ${lieu}. En ligne sur ${sitePage('/#agenda')}. Identifiant : ${res.id}`,
        target: titre,
        details: { evenement: res.id, cree: true },
      };
    }
    needOne(given);
    const event = await eventOf(eventId);
    const next = patch(event, given);
    const done = changes(event, next, {
      title: 'titre',
      date: ['date', day],
      place: 'lieu',
      stand: 'stand',
      status: ['statut', (s) => STATUS_LABELS[s]],
      replay_url: 'replay',
      display_order: 'ordre',
      shop_pickup: ['retrait boutique', yesNo],
    });
    if (done.length === 0)
      return { text: 'Rien n’a changé : la date avait déjà ces valeurs.', unchanged: true };
    must(await saveEvent({ ...next, replay_url: next.replay_url ?? '' }));
    return {
      text: `Agenda du site, ${quoted(next.title)}\n${list(done, (c) => c)}`,
      target: next.title,
      details: { evenement: eventId, changements: done },
    };
  },
});

export const AGENDA_TOOLS: readonly ToolDef[] = [agendaSite, enregistrerDateAgenda];

export const AGENDA_DELETIONS: Record<string, Deletion> = {
  date_agenda: {
    label: 'une date de l’agenda du site',
    covers: ['events/actions.ts#deleteEvent'],
    async preview(eventId) {
      const event = await eventOf(eventId);
      const supabase = await createServerClient();
      const { count: orders, error } = await supabase
        .from('shop_orders')
        .select('id', { count: 'exact', head: true })
        .eq('pickup_event_id', eventId)
        .in('status', ['paid', 'ready']);
      if (error) throw new Error(`[mcp] commandes en retrait : ${error.message}`);
      return {
        title: `Supprimer de l’agenda du site ${quoted(event.title)}`,
        lines: [
          ['Date', `${day(event.date)}, ${event.place}`],
          ['Statut', STATUS_LABELS[event.status]],
          ...(orders
            ? [
                [
                  'Commandes à retirer sur ce salon',
                  `${orders}, elles perdront leur lieu de retrait`,
                ] as const,
              ]
            : []),
        ],
        warning: 'La suppression ne se défait pas.',
      };
    },
    async run(eventId) {
      const event = await eventOf(eventId);
      must(await deleteEvent(eventId));
      return {
        text: `Supprimé de l’agenda du site : ${quoted(event.title)}.`,
        target: event.title,
      };
    },
  },
};
