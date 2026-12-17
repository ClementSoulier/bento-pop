'use client';

import { useState } from 'react';
import { PhotoUploader } from '@/components/PhotoUploader';
import type { ImageUse } from '@/lib/mcp/image-uses';
import { keepUploadedImage } from '../../actions';

type Props = { token: string; use: ImageUse; initialUrl: string | null };

export function UploadForm({ token, use, initialUrl }: Props) {
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const keep = async (uploaded: string) => {
    const res = await keepUploadedImage(token, uploaded);
    if (res.ok) setUrl(uploaded);
    else setError(res.error);
  };

  // Une image qui garde ses proportions n'a rien à recadrer : le serveur la met à sa taille.
  const send = async (file: File) => {
    setPending(true);
    setError(null);
    try {
      const body = new FormData();
      body.set('file', file);
      const res = await fetch(`/mcp/depot/${token}`, { method: 'POST', body });
      const json = (await res.json()) as { image_url?: string; error?: string };
      if (json.image_url) setUrl(json.image_url);
      else setError(json.error ?? 'L’image n’est pas passée.');
    } catch {
      setError('L’image n’est pas passée. Vérifie la connexion et réessaie.');
    } finally {
      setPending(false);
    }
  };

  if (url) {
    return (
      <>
        <p className="mb-4 font-semibold">
          C’est déposé. Reviens dans Claude et dis-lui que l’image est prête.
        </p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt="L’image déposée"
          className="max-h-[320px] max-w-full rounded-admin-input border border-admin-border"
        />
      </>
    );
  }
  return (
    <>
      <p className="mb-4 font-semibold">{use.label}</p>
      {use.aspect ? (
        <PhotoUploader
          currentUrl={null}
          bucket={use.bucket}
          pathPrefix={use.prefix}
          aspect={use.aspect}
          targetSize={use.width}
          outputFormat={use.format}
          requireTransparency={use.transparent}
          modalLabel={use.label}
          buttonLabel="Choisir la photo"
          showPreview={false}
          onUploaded={(uploaded) => void keep(uploaded)}
        />
      ) : (
        <label className="admin-btn cursor-pointer">
          {pending ? 'Envoi…' : 'Choisir la photo'}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={pending}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void send(file);
            }}
          />
        </label>
      )}
      {error ? (
        <p role="alert" className="mt-3 text-[13px] text-bento-red">
          {error}
        </p>
      ) : null}
    </>
  );
}
