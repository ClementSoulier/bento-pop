'use client';

import { useRef, useState, useTransition } from 'react';
import { Field, Modal } from '@/components/Modal';
import { PlusIcon } from '@/components/icons';
import { clsx } from '@/lib/clsx';
import {
  accountStatus,
  invitationMessage,
  parisDateTime,
  since,
  type AccountStatus,
  type ClosedAccount,
  type TeamAccount,
} from '@/lib/team-accounts';
import type { TeamAccounts } from '@/lib/team-accounts-data';
import {
  createTeamAccount,
  issueAccessLink,
  restoreTeamAccount,
  revokeTeamAccount,
  type IssuedLink,
} from './actions';

type Role = 'admin' | 'editor';

type Dialog =
  | { kind: 'create' }
  | { kind: 'link'; account: TeamAccount }
  | { kind: 'revoke'; account: TeamAccount }
  | { kind: 'restore'; account: ClosedAccount };

type Props = {
  accounts: TeamAccounts;
  selfId: string;
  canManage: boolean;
  /** L'heure du serveur : les durées s'affichent pareil avant et après hydratation. */
  now: string;
};

const TH = 'px-4 py-2.5';
const HEAD = 'font-mono text-[10px] uppercase tracking-[0.15em] text-admin-muted';

export function AccountsClient({ accounts, selfId, canManage, now: nowIso }: Props) {
  const now = new Date(nowIso);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  return (
    <>
      <div className="mb-5 flex items-start justify-between gap-6">
        <p className="max-w-[80ch] text-[12px] text-admin-muted">
          Les personnes qui peuvent entrer dans ce back-office. Un admin peut tout faire ; un
          éditeur aussi, sauf gérer les comptes. La dernière connexion est la dernière saisie du mot
          de passe : la session reste ouverte ensuite, la dernière action du journal est donc
          souvent plus récente.
        </p>
        {canManage ? (
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            onClick={() => setDialog({ kind: 'create' })}
          >
            <PlusIcon />
            Créer un compte
          </button>
        ) : null}
      </div>

      {warning ? (
        <div role="alert" className="admin-card mb-5 border-l-4 border-l-bento-red p-4 text-[13px]">
          {warning}
        </div>
      ) : null}

      <div className="admin-card overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-admin-border bg-admin-surface-2">
            <tr className={HEAD}>
              <th className={TH}>Compte</th>
              <th className={TH}>État</th>
              <th className={TH}>Dernière connexion</th>
              <th className={TH}>Dernière action</th>
              <th className={TH}>Créé le</th>
              {canManage ? <th className={clsx(TH, 'text-right')}>Gérer</th> : null}
            </tr>
          </thead>
          <tbody>
            {accounts.open.map((account) => {
              const status = accountStatus(account, now);
              return (
                <tr
                  key={account.id}
                  className="border-b border-admin-border align-top last:border-b-0"
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold break-all">
                      {account.email || 'Adresse inconnue'}
                    </div>
                    <div className="text-[11px] text-admin-muted">
                      {account.role === 'admin' ? 'Admin' : 'Éditeur'}
                      {account.id === selfId ? ' · toi' : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusCell status={status} />
                  </td>
                  <td className="px-4 py-3">
                    <When iso={account.lastSignInAt} now={now} never="Jamais" />
                  </td>
                  <td className="px-4 py-3">
                    <When iso={account.lastAction?.at ?? null} now={now} never="Aucune" />
                    {account.lastAction ? (
                      <div className="font-mono text-[11px] text-admin-muted">
                        {account.lastAction.action}
                      </div>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-admin-muted">
                    {dateOnly(account.createdAt)}
                  </td>
                  {canManage ? (
                    <td className="px-4 py-3">
                      {account.id === selfId ? null : (
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            className="admin-btn admin-btn-sm"
                            onClick={() => setDialog({ kind: 'link', account })}
                          >
                            {status.kind === 'active' ? 'Nouveau mot de passe' : 'Nouveau lien'}
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-sm admin-btn-danger"
                            onClick={() => setDialog({ kind: 'revoke', account })}
                          >
                            Révoquer
                          </button>
                        </div>
                      )}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {accounts.closed.length > 0 ? (
        <section className="mt-8" aria-labelledby="comptes-sans-acces">
          <h2 id="comptes-sans-acces" className="mb-3 text-[14px] font-semibold">
            Sans accès
          </h2>
          <div className="admin-card overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-admin-border bg-admin-surface-2">
                <tr className={HEAD}>
                  <th className={TH}>Compte</th>
                  <th className={TH}>Accès</th>
                  <th className={TH}>Dernière connexion</th>
                  <th className={TH}>Créé le</th>
                  {canManage ? <th className={clsx(TH, 'text-right')}>Gérer</th> : null}
                </tr>
              </thead>
              <tbody>
                {accounts.closed.map((account) => (
                  <tr
                    key={account.id}
                    className="border-b border-admin-border align-top last:border-b-0"
                  >
                    <td className="px-4 py-3 font-semibold break-all">
                      {account.email || 'Adresse inconnue'}
                    </td>
                    <td className="px-4 py-3">
                      {account.revoked ? (
                        <>
                          <div>Révoqué le {parisDateTime(account.revoked.at)}</div>
                          <div className="text-[11px] break-all text-admin-muted">
                            par {account.revoked.by}
                          </div>
                        </>
                      ) : (
                        'Jamais eu accès'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <When iso={account.lastSignInAt} now={now} never="Jamais" />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-admin-muted">
                      {dateOnly(account.createdAt)}
                    </td>
                    {canManage ? (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          className="admin-btn admin-btn-sm"
                          onClick={() => setDialog({ kind: 'restore', account })}
                        >
                          {account.revoked ? 'Rétablir l’accès' : 'Donner l’accès'}
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {dialog?.kind === 'revoke' ? (
        <RevokeDialog
          account={dialog.account}
          onClose={() => setDialog(null)}
          onRevoked={(message) => {
            setWarning(message);
            setDialog(null);
          }}
        />
      ) : dialog ? (
        <LinkDialog dialog={dialog} onClose={() => setDialog(null)} />
      ) : null}
    </>
  );
}

function StatusCell({ status }: { status: AccountStatus }) {
  switch (status.kind) {
    case 'active':
      return <span className="admin-badge admin-badge-success">Actif</span>;
    case 'invited':
      return (
        <>
          <span className="admin-badge admin-badge-info">Invitation en attente</span>
          <div className="mt-1 text-[11px] text-admin-muted">
            Lien valable jusqu’au {parisDateTime(status.expiresAt)}
          </div>
        </>
      );
    case 'invitation_expired':
      return (
        <>
          <span className="admin-badge admin-badge-warn">Invitation périmée</span>
          <div className="mt-1 text-[11px] text-admin-muted">
            Depuis le {parisDateTime(status.expiresAt)}
          </div>
        </>
      );
    case 'unfinished':
      return (
        <>
          <span className="admin-badge admin-badge-warn">À terminer</span>
          <div className="mt-1 text-[11px] text-admin-muted">
            Double authentification pas encore enregistrée
          </div>
        </>
      );
    case 'unknown':
      return <span className="admin-badge admin-badge-muted">État illisible</span>;
  }
}

function When({ iso, now, never }: { iso: string | null; now: Date; never: string }) {
  if (!iso) return <span className="text-admin-muted">{never}</span>;
  return (
    <>
      <div>{since(iso, now)}</div>
      <time dateTime={iso} className="whitespace-nowrap text-[11px] text-admin-muted">
        {parisDateTime(iso)}
      </time>
    </>
  );
}

const DATE_ONLY = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
  timeZone: 'Europe/Paris',
});

function dateOnly(iso: string): string {
  return DATE_ONLY.format(new Date(iso));
}

/** Créer, rétablir, refaire un lien : trois gestes qui finissent tous sur un lien à envoyer. */
function LinkDialog({
  dialog,
  onClose,
}: {
  dialog: Exclude<Dialog, { kind: 'revoke' }>;
  onClose: () => void;
}) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('editor');
  const [issued, setIssued] = useState<IssuedLink | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const reset = dialog.kind === 'link' && accountStatus(dialog.account).kind === 'active';
  const title = issued
    ? 'Lien à envoyer'
    : dialog.kind === 'create'
      ? 'Créer un compte'
      : dialog.account.email || 'Adresse inconnue';
  const verb =
    dialog.kind === 'create'
      ? 'Créer le compte'
      : dialog.kind === 'restore'
        ? 'Donner l’accès'
        : 'Créer le lien';

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result =
        dialog.kind === 'create'
          ? await createTeamAccount({ email, role })
          : dialog.kind === 'restore'
            ? await restoreTeamAccount({ userId: dialog.account.id, role })
            : await issueAccessLink({ userId: dialog.account.id });
      if (result.ok) setIssued(result);
      else setError(result.error);
    });
  };

  return (
    <Modal
      open
      onOpenChange={(open) => (open || pending ? null : onClose())}
      crumbs="Comptes admin"
      title={title}
    >
      {issued ? (
        <IssuedLinkPanel issued={issued} onClose={onClose} />
      ) : (
        <form onSubmit={submit} className="space-y-5" noValidate>
          {dialog.kind === 'create' ? (
            <Field label="Adresse email" hint="Elle servira d’identifiant de connexion.">
              <input
                type="email"
                autoFocus
                autoComplete="off"
                className="admin-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
          ) : null}
          {dialog.kind === 'link' ? (
            <p className="text-[13px] leading-[1.55]">
              {reset
                ? 'La personne choisira un nouveau mot de passe en ouvrant le lien. L’ancien marche tant que le lien n’a pas servi, et son appli d’authentification reste demandée.'
                : 'Le lien précédent cessera de marcher, celui-ci le remplace.'}
            </p>
          ) : (
            <Field label="Rôle">
              <select
                className="admin-select"
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
              >
                <option value="editor">Éditeur : tout, sauf gérer les comptes</option>
                <option value="admin">Admin : tout, y compris créer et révoquer des comptes</option>
              </select>
            </Field>
          )}
          {dialog.kind === 'link' ? null : (
            <p className="text-[12px] leading-[1.55] text-admin-muted">
              Aucun mail ne part d’ici : tu obtiendras un lien à envoyer toi-même, sur lequel la
              personne choisira son mot de passe.
            </p>
          )}
          <ErrorBox error={error} />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="admin-btn admin-btn-ghost"
              onClick={onClose}
              disabled={pending}
            >
              Annuler
            </button>
            <button type="submit" className="admin-btn admin-btn-primary" disabled={pending}>
              {pending ? 'Un instant…' : verb}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function IssuedLinkPanel({ issued, onClose }: { issued: IssuedLink; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  // Ce panneau n'existe qu'après un clic, jamais au rendu du serveur.
  const message = invitationMessage({ ...issued, url: `${window.location.origin}${issued.path}` });

  const copy = async () => {
    setError(null);
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
    } catch {
      area.current?.focus();
      area.current?.select();
      if (document.execCommand('copy')) setCopied(true);
      else setError('Copie refusée par le navigateur : le message est sélectionné, copie-le.');
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-[13px] leading-[1.55]">
        Envoie ce message à la personne, en privé. <strong>Il ne sera plus affiché</strong> : si tu
        le perds, il faudra créer un nouveau lien.
      </p>
      <textarea
        ref={area}
        readOnly
        rows={9}
        className="admin-textarea text-[13px]"
        value={message}
        onFocus={(e) => e.currentTarget.select()}
        aria-label="Message à envoyer"
      />
      <ErrorBox error={error} />
      <div className="flex justify-end gap-2">
        <button type="button" className="admin-btn admin-btn-ghost" onClick={onClose}>
          Fermer
        </button>
        <button type="button" className="admin-btn admin-btn-primary" onClick={copy}>
          {copied ? 'Message copié' : 'Copier le message'}
        </button>
      </div>
    </div>
  );
}

function RevokeDialog({
  account,
  onClose,
  onRevoked,
}: {
  account: TeamAccount;
  onClose: () => void;
  onRevoked: (warning: string | null) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const revoke = () => {
    setError(null);
    startTransition(async () => {
      const result = await revokeTeamAccount({ userId: account.id });
      if (result.ok) onRevoked(result.warning ?? null);
      else setError(result.error);
    });
  };

  return (
    <Modal
      open
      onOpenChange={(open) => (open || pending ? null : onClose())}
      crumbs="Comptes admin"
      title="Révoquer l’accès"
      footer={
        <>
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={onClose}
            disabled={pending}
          >
            Annuler
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-danger"
            onClick={revoke}
            disabled={pending}
          >
            {pending ? 'Un instant…' : 'Révoquer l’accès'}
          </button>
        </>
      }
    >
      <p className="text-[13px] leading-[1.55]">
        <strong className="break-all">{account.email || 'Ce compte'}</strong> perdra l’accès au
        back-office tout de suite, même si une page est ouverte. Son mot de passe ne marchera plus.
      </p>
      <p className="mt-3 text-[12px] leading-[1.55] text-admin-muted">
        Rien de ce que cette personne a fait n’est effacé, et tu pourras rétablir l’accès plus tard.
      </p>
      <div className="mt-4">
        <ErrorBox error={error} />
      </div>
    </Modal>
  );
}

function ErrorBox({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="rounded-admin-input border border-admin-border bg-admin-red-soft px-3 py-2 text-[12px] text-bento-red"
    >
      {error}
    </div>
  );
}
