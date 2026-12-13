'use client';

/** Ouvre la fenêtre d'impression du navigateur. */
export function PrintButton() {
  return (
    <button
      type="button"
      className="admin-btn admin-btn-primary admin-btn-sm"
      onClick={() => window.print()}
    >
      Ouvrir l’impression
    </button>
  );
}
