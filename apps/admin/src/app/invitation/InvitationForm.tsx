'use client';

import { useEffect, useState, useTransition } from 'react';
import { clsx } from '@/lib/clsx';
import { PASSWORD_MIN, passwordProblem } from '@/lib/password-rules';
import { chooseInvitationPassword, openInvitation } from './actions';

type Link =
  | { state: 'checking' }
  | { state: 'dead'; error: string }
  | { state: 'ready'; email: string };

const UNREACHABLE = 'Le back-office ne répond pas. Vérifie ta connexion et recharge la page.';

export function InvitationForm() {
  const [link, setLink] = useState<Link>({ state: 'checking' });
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let latest = 0;
    const check = () => {
      const current = ++latest;
      const show = (next: Link) => {
        if (current === latest) setLink(next);
      };
      setError(null);
      show({ state: 'checking' });
      openInvitation(window.location.hash.slice(1)).then(
        (result) =>
          show(
            result.ok
              ? { state: 'ready', email: result.email }
              : { state: 'dead', error: result.error },
          ),
        () => show({ state: 'dead', error: UNREACHABLE }),
      );
    };
    check();
    // Un nouveau lien collé dans le même onglet ne change que le fragment : le
    // navigateur ne recharge pas la page, et l'ancien refus resterait affiché.
    window.addEventListener('hashchange', check);
    return () => {
      latest = -1;
      window.removeEventListener('hashchange', check);
    };
  }, []);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const problem =
      passwordProblem(password) ??
      (password === confirmation ? null : 'Les deux mots de passe ne sont pas identiques.');
    setError(problem);
    if (problem) return;
    startTransition(async () => {
      // Réussie, l'action emmène sur la double authentification sans rien rendre.
      const result = await chooseInvitationPassword(window.location.hash.slice(1), password);
      if (result) setError(result.error);
    });
  };

  if (link.state === 'checking') {
    return <p className="text-[14px] text-admin-muted">Vérification du lien…</p>;
  }
  if (link.state === 'dead') {
    return (
      <p role="alert" className="text-[14px] leading-[1.55] text-admin-ink-2">
        {link.error}
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <p className="text-[14px] leading-[1.55] text-admin-ink-2">
        Tu te connecteras avec cette adresse. L’étape suivante demande une appli d’authentification
        sur ton téléphone.
      </p>
      <Field label="Email">
        <input
          type="email"
          readOnly
          autoComplete="username"
          className="admin-input bg-admin-bg"
          value={link.email}
        />
      </Field>
      <Field label={`Mot de passe (${PASSWORD_MIN} caractères minimum)`}>
        <input
          type="password"
          autoFocus
          autoComplete="new-password"
          className="admin-input"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Field>
      <Field label="Le même, une deuxième fois">
        <input
          type="password"
          autoComplete="new-password"
          className="admin-input"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
        />
      </Field>
      {error ? (
        <div
          role="alert"
          className="rounded-admin-input border border-admin-border bg-admin-red-soft px-3 py-2 text-[12px] text-bento-red"
        >
          {error}
        </div>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className={clsx('admin-btn admin-btn-primary admin-btn-full', pending && 'opacity-70')}
      >
        {pending ? 'Enregistrement…' : 'Continuer'}
      </button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.1em] text-admin-muted">
        {label}
      </span>
      {children}
    </label>
  );
}
