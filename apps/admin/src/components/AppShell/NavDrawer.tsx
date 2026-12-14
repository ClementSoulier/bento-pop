'use client';

import {
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { MenuIcon } from '@/components/icons';

/**
 * Le menu replié sous 1 024 px : `Sidebar` s'y ouvre en tiroir, par le bouton
 * que porte chaque `Topbar`. Les deux vivent loin l'un de l'autre dans la page,
 * d'où ce contexte.
 */
const NavDrawerContext = createContext<{
  open: boolean;
  setOpen: (open: boolean) => void;
  /** Le bouton qui ouvre : le focus lui revient à la fermeture. */
  buttonRef: RefObject<HTMLButtonElement | null>;
}>({
  open: false,
  setOpen: () => {},
  buttonRef: { current: null },
});

export const useNavDrawer = () => useContext(NavDrawerContext);

export function NavDrawerProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const value = useMemo(() => ({ open, setOpen, buttonRef }), [open]);
  return <NavDrawerContext.Provider value={value}>{children}</NavDrawerContext.Provider>;
}

export function NavDrawerButton() {
  const { open, setOpen, buttonRef } = useNavDrawer();
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label="Ouvrir le menu"
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={() => setOpen(true)}
      className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-admin-ink transition-colors hover:bg-admin-bg lg:hidden"
    >
      <MenuIcon className="h-5 w-5" />
    </button>
  );
}
