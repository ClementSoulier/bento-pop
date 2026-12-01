'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/browser';
import { clsx } from '@/lib/clsx';

type Props = {
  step: 'enroll' | 'verify';
  email: string;
  next: string;
};

type Enrollment = { factorId: string; qrCode: string; secret: string };

const CODE = /^\d{6}$/;

/**
 * Enregistrement d'une appli d'authentification (TOTP), puis saisie de son code.
 * Le niveau `aal2` obtenu ici vaut pour la session ; le serveur le relit dans le
 * jeton à chaque page (`lib/auth.ts`).
 */
export function MfaForm({ step, email, next }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);

  const startEnrollment = () => {
    setError(null);
    startTransition(async () => {
      const supabase = createClient();
      // Un enregistrement abandonné laisse un facteur non vérifié : on le retire
      // pour repartir d'un QR code neuf.
      const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) {
        setError('Impossible de lire tes facteurs. Recharge la page.');
        return;
      }
      for (const factor of factors.all) {
        if (factor.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `Back-office ${new Date().toISOString().slice(0, 10)}`,
        issuer: 'Bento Pop admin',
      });
      if (enrollError || !data) {
        setError('L’enregistrement a échoué. Recharge la page et réessaie.');
        return;
      }
      setEnrollment({ factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret });
    });
  };

  const verify = (event: React.FormEvent) => {
    event.preventDefault();
    const value = code.replace(/\s/g, '');
    if (!CODE.test(value)) {
      setError('Le code compte 6 chiffres.');
      return;
    }
    setError(null);
    startTransition(async () => {
      const supabase = createClient();
      let factorId = enrollment?.factorId;
      if (!factorId) {
        const { data } = await supabase.auth.mfa.listFactors();
        factorId = data?.totp[0]?.id;
      }
      if (!factorId) {
        setError('Aucune appli d’authentification trouvée. Recharge la page.');
        return;
      }
      const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: value,
      });
      if (verifyError) {
        setError('Code incorrect ou expiré. Attends le suivant et réessaie.');
        setCode('');
        return;
      }
      router.replace(next);
      router.refresh();
    });
  };

  if (step === 'enroll' && !enrollment) {
    return (
      <>
        <p className="mb-6 text-[14px] leading-[1.55] text-admin-ink-2">
          Le back-office demande une double authentification. Installe une appli d’authentification
          sur ton téléphone (Google Authenticator, 1Password, Authy…), puis enregistre le compte{' '}
          <strong className="font-semibold">{email}</strong> en scannant le QR code.
        </p>
        <ErrorBox error={error} />
        <button
          type="button"
          onClick={startEnrollment}
          disabled={pending}
          className={clsx('admin-btn admin-btn-primary admin-btn-full', pending && 'opacity-70')}
        >
          {pending ? 'Préparation…' : 'Afficher le QR code'}
        </button>
      </>
    );
  }

  return (
    <form onSubmit={verify} className="space-y-4" noValidate>
      {enrollment ? (
        <div className="space-y-3">
          <p className="text-[14px] leading-[1.55] text-admin-ink-2">
            Scanne ce QR code avec ton appli, puis saisis le code à 6 chiffres qu’elle affiche.
          </p>
          {/* QR code en SVG fourni par le serveur d'Auth : pas d'optimisation d'image. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={enrollment.qrCode}
            alt="QR code à scanner avec l’appli d’authentification"
            width={200}
            height={200}
            className="mx-auto rounded-admin-input border border-admin-border bg-white p-2"
          />
          <p className="text-[12px] text-admin-muted">
            Sans appareil photo, saisis cette clé dans l’appli :{' '}
            <code className="select-all break-all font-mono text-admin-ink-2">
              {enrollment.secret}
            </code>
          </p>
        </div>
      ) : (
        <p className="text-[14px] leading-[1.55] text-admin-ink-2">
          Saisis le code à 6 chiffres affiché par ton appli d’authentification.
        </p>
      )}

      <label className="block">
        <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.1em] text-admin-muted">
          Code
        </span>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={7}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="admin-input font-mono tracking-[0.3em]"
          placeholder="123456"
        />
      </label>

      <ErrorBox error={error} />

      <button
        type="submit"
        disabled={pending}
        className={clsx('admin-btn admin-btn-primary admin-btn-full', pending && 'opacity-70')}
      >
        {pending ? 'Vérification…' : 'Valider'}
      </button>
    </form>
  );
}

function ErrorBox({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="mb-4 rounded-admin-input border border-admin-border bg-admin-red-soft px-3 py-2 text-[12px] text-bento-red"
    >
      {error}
    </div>
  );
}
