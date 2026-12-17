/**
 * Ce qu'Expo répond, et ce qu'on en fait. Chantier 17, §4.5 et D7.
 *
 * Deux réponses, à deux moments. Le **ticket**, tout de suite : Expo a pris
 * le message, ou le refuse. L'**accusé de réception**, au moins 15 minutes
 * plus tard et effacé à 24 heures : Apple ou Google a délivré, ou non. Seul
 * l'un ou l'autre révèle `DeviceNotRegistered`, et c'est ce qui révoque un
 * appareil.
 */

/** Les formes d'`expo-server-sdk`, réduites à ce qu'on lit. */
export type PushTicket =
  | { status: 'ok'; id: string }
  | {
      status: 'error';
      message: string;
      /** `maybeSent` : la requête a échoué sans qu'on sache si Expo l'a reçue (chantier 59). */
      details?: { error?: string; maybeSent?: boolean };
    };

export type PushReceipt =
  | { status: 'ok' }
  | { status: 'error'; message: string; details?: { error?: string } };

/**
 * Posé par `sender.ts` sur chaque message d'un lot dont la requête a échoué :
 * réseau, service indisponible, ou `UNAUTHORIZED` quand la sécurité renforcée
 * d'Expo attend un jeton qu'on n'a pas (D17).
 */
export const REQUEST_FAILED = 'RequestFailed';

/** La connexion ne s'est pas ouverte : rien n'a pu partir. */
const NOT_CONNECTED = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'UND_ERR_CONNECT_TIMEOUT',
]);

/**
 * La requête a échoué : Expo a-t-il pu la recevoir quand même ? Non si la connexion ne
 * s'est pas ouverte, ou s'il a répondu qu'il n'en voulait pas (4xx, 503). Dans le doute,
 * oui : la réponse a pu se perdre après l'envoi (502, connexion coupée). Chantier 59.
 */
export function maybeSent(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return true;
  const { statusCode, code, syscall, cause } = error as Record<string, unknown>;
  if (typeof statusCode === 'number') {
    return statusCode !== 503 && (statusCode < 400 || statusCode >= 500);
  }
  if (syscall === 'connect' || (typeof code === 'string' && NOT_CONNECTED.has(code))) return false;
  return cause === undefined ? true : maybeSent(cause);
}

/** L'appareil ne recevra plus rien : on cesse de lui écrire (D7). */
export const DEVICE_NOT_REGISTERED = 'DeviceNotRegistered';

export type SentTo = { tokenId: string };

export type TicketsReading = {
  /** Les tickets acceptés, à relire plus tard. */
  accepted: { ticketId: string; tokenId: string }[];
  /** Les appareils à révoquer tout de suite. */
  revoke: string[];
  /** Ce qui mérite d'apparaître au contrôle de santé. */
  errors: string[];
  /** Vrai quand aucune requête n'a abouti : Expo était injoignable. */
  unreachable: boolean;
  /** Les appareils à qui rien n'est parti, c'est sûr : on peut leur réécrire (chantier 59). */
  notSent: string[];
};

function errorCode(answer: { message: string; details?: { error?: string } }): string {
  return answer.details?.error ?? 'Error';
}

function explain(answer: { message: string; details?: { error?: string } }): string {
  return `${errorCode(answer)} : ${answer.message}`.slice(0, 500);
}

/**
 * Les tickets, dans l'ordre des messages envoyés. Un ticket manquant compte
 * comme une erreur : Expo en rend un par message, ou rien n'est fiable.
 */
export function readTickets(sent: SentTo[], tickets: PushTicket[]): TicketsReading {
  const reading: TicketsReading = {
    accepted: [],
    revoke: [],
    errors: [],
    unreachable: false,
    notSent: [],
  };
  let requestFailures = 0;

  sent.forEach((message, index) => {
    const ticket = tickets[index];
    if (!ticket) {
      reading.errors.push("MissingTicket : Expo n'a pas rendu de ticket pour ce message");
      return;
    }
    if (ticket.status === 'ok') {
      reading.accepted.push({ ticketId: ticket.id, tokenId: message.tokenId });
      return;
    }
    const code = errorCode(ticket);
    if (code === DEVICE_NOT_REGISTERED) {
      reading.revoke.push(message.tokenId);
    } else {
      if (code === REQUEST_FAILED) {
        requestFailures += 1;
        if (!ticket.details?.maybeSent) reading.notSent.push(message.tokenId);
      }
      reading.errors.push(explain(ticket));
    }
  });

  reading.unreachable = sent.length > 0 && requestFailures === sent.length;
  reading.errors = [...new Set(reading.errors)];
  return reading;
}

export type TicketToCheck = { ticketId: string; tokenId: string };

export type ReceiptsReading = {
  /** Les tickets dont l'accusé est arrivé, et ce qu'il dit. */
  checked: { ticketId: string; status: string }[];
  revoke: string[];
  errors: string[];
};

/**
 * Les accusés. Un ticket sans accusé n'est pas encore relu : Expo peut mettre
 * jusqu'à 30 minutes sous charge, on repassera au battement suivant.
 */
export function readReceipts(
  tickets: TicketToCheck[],
  receipts: Record<string, PushReceipt | undefined>,
): ReceiptsReading {
  const reading: ReceiptsReading = { checked: [], revoke: [], errors: [] };

  for (const ticket of tickets) {
    const receipt = receipts[ticket.ticketId];
    if (!receipt) continue;
    if (receipt.status === 'ok') {
      reading.checked.push({ ticketId: ticket.ticketId, status: 'ok' });
      continue;
    }
    const code = errorCode(receipt);
    reading.checked.push({ ticketId: ticket.ticketId, status: code });
    if (code === DEVICE_NOT_REGISTERED) {
      reading.revoke.push(ticket.tokenId);
    } else {
      reading.errors.push(explain(receipt));
    }
  }

  reading.revoke = [...new Set(reading.revoke)];
  reading.errors = [...new Set(reading.errors)];
  return reading;
}
