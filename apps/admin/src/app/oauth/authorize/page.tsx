import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import logo from '@bento-pop/brand/assets/logo/bento-pop.png';
import { requireAdmin } from '@/lib/auth';
import { adminUrl, mcpResource } from '@/lib/mcp/config';
import { AUTHORIZATION_FIELDS, checkAuthorization } from '@/lib/mcp/oauth';
import { isMcpEnabled } from '@/lib/mcp/store';
import { answerAuthorization } from './actions';

export const metadata: Metadata = { title: 'Autoriser Claude' };

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const MODES = [
  { value: 'read', title: 'Lire seulement', text: 'Il répond à tes questions, sans rien changer.' },
  {
    value: 'write',
    title: 'Lire et modifier',
    text: 'Il corrige, range, prépare et publie à ta demande. Les gestes qui ne se rattrapent pas attendent ton oui ou ton clic.',
  },
] as const;

/**
 * « Claude demande l'accès » (chantier 66) : la page où Claude envoie la personne pour se
 * brancher. Elle exige la connexion habituelle, double authentification comprise.
 */
export default async function AuthorizePage({ searchParams }: Props) {
  const admin = await requireAdmin();
  const raw = await searchParams;
  // Un paramètre répété n'est pas une demande de Claude : il est ignoré, donc refusé.
  // Seuls les champs connus suivent : l'adresse ne peut pas répondre à la place de la personne.
  const params = Object.fromEntries(
    AUTHORIZATION_FIELDS.map((key) => {
      const v = raw[key];
      return [key, typeof v === 'string' ? v : undefined];
    }),
  );

  const enabled = await isMcpEnabled();
  const check = checkAuthorization(params, { resource: mcpResource(), issuer: adminUrl() });
  if (enabled && !check.ok && check.redirect) redirect(check.redirect);

  return (
    <main className="grid min-h-screen place-items-center bg-admin-bg p-4 sm:p-10">
      <div className="admin-card w-full max-w-[460px] p-6 sm:p-8">
        <Image src={logo} alt="Bento Pop" priority className="mb-6 w-[110px]" />
        <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.25em] text-admin-muted">
          Bento Pop · admin
        </p>
        {!enabled ? (
          <Notice title="Accès éteint">
            Claude ne peut pas se brancher au back-office pour l’instant. Un administrateur l’allume
            sur la page{' '}
            <Link className="underline" href="/acces-claude">
              Accès Claude
            </Link>
            .
          </Notice>
        ) : !check.ok ? (
          <Notice title="Demande refusée">
            {check.message} Relance la connexion depuis Claude.
          </Notice>
        ) : (
          <>
            <h1 className="font-display mb-3 text-[28px] !leading-[1.15]">
              Claude demande l’accès
            </h1>
            <p className="mb-5 text-[14px]">
              <b>{check.request.client.name}</b> agira au nom de <b>{admin.email}</b>, avec tes
              droits. Le navigateur repartira vers{' '}
              <b>{new URL(check.request.redirectUri).hostname}</b>.
            </p>
            <form action={answerAuthorization}>
              {Object.entries(params).map(([key, v]) =>
                v === undefined ? null : <input key={key} type="hidden" name={key} value={v} />,
              )}
              <fieldset className="mb-5 space-y-2.5">
                <legend className="sr-only">Ce que Claude peut faire</legend>
                {MODES.map((mode) => (
                  <label
                    key={mode.value}
                    className="flex cursor-pointer gap-3 rounded-[10px] border border-admin-border p-3.5 outline outline-2 -outline-offset-1 outline-transparent has-[:checked]:bg-admin-yellow-soft has-[:checked]:outline-admin-ink"
                  >
                    <input
                      type="radio"
                      name="mode"
                      value={mode.value}
                      defaultChecked={mode.value === 'write'}
                      className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-admin-ink"
                    />
                    <span>
                      <span className="block font-semibold">{mode.title}</span>
                      <span className="block text-[13px] text-admin-muted">{mode.text}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <div className="flex gap-2.5">
                <button name="answer" value="deny" className="admin-btn flex-1 py-3">
                  Refuser
                </button>
                <button
                  name="answer"
                  value="allow"
                  className="admin-btn admin-btn-accent flex-1 py-3"
                >
                  Autoriser
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </main>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <h1 className="font-display mb-3 text-[28px] !leading-[1.15]">{title}</h1>
      <p className="text-[14px]">{children}</p>
    </>
  );
}
