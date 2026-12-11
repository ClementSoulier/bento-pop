import logo from '@bento-pop/brand/assets/logo/bento-pop.png';
import { popySrc } from '@/components/popy';
import {
  boxHTML,
  vignetteHTML,
  type BoxItem,
  type CoreVignette,
  type VignetteOptions,
} from '@bento-pop/ui/vignette';

/**
 * Une vignette au cadre du design (chantier 43, §7.1) : le HTML du noyau
 * (`@bento-pop/ui/vignette`, partagé avec le site depuis le chantier 48),
 * tout texte échappé, et la feuille `@bento-pop/ui/vignette.css`, dont les
 * jetons vivent sous `.mbp-scope`.
 */
export function VignetteFrame({
  vignette,
  width = 189,
  side,
  size,
  empty,
  still,
  label,
  className,
}: {
  vignette: CoreVignette;
  /** Largeur en points : 189 pour la taille M du design. */
  width?: number;
  side?: VignetteOptions['side'];
  size?: VignetteOptions['size'];
  empty?: boolean;
  /** Sans le reflet animé de la brillante. */
  still?: boolean;
  label?: string;
  className?: string;
}) {
  const html = vignetteHTML(vignette, {
    width,
    side,
    size,
    empty,
    static: still,
    label,
    popySrc,
    logoSrc: logo.src,
  });
  return (
    <span
      className={`mbp-scope inline-flex${className ? ` ${className}` : ''}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** Une boîte (une série) au cadre du design : rangées E1, cases vides, couvercle. */
export function BoxFrame({
  title,
  tint,
  items,
  illustration,
  width = 370,
  lid,
  still,
}: {
  title: string;
  tint?: string;
  items: BoxItem[];
  illustration?: string | null;
  width?: number;
  lid?: 'closed' | 'open' | 'none';
  still?: boolean;
}) {
  const html = boxHTML(
    { title, tint, items, illustration },
    { width, lid, static: still, popySrc, logoSrc: logo.src },
  );
  return <div className="mbp-scope" dangerouslySetInnerHTML={{ __html: html }} />;
}
