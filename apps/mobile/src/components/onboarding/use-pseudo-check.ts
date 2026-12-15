import { useEffect, useState } from 'react';
import { checkPseudoAvailability, type PseudoCheck } from '@/lib/pseudo';

/**
 * L'état d'un pseudo saisi, vérifié 350 ms après la dernière frappe. `again`
 * change pour le revérifier sans frappe : on vient de nous dire qu'il est pris.
 */
export function usePseudoCheck(pseudo: string, again = 0): PseudoCheck {
  const [check, setCheck] = useState<PseudoCheck>({ status: 'idle' });
  // Debounce le check (350ms) pour ne pas spammer Supabase à chaque keystroke.
  useEffect(() => {
    if (pseudo.length === 0) {
      setCheck({ status: 'idle' });
      return;
    }
    setCheck({ status: 'checking' });
    const t = setTimeout(async () => {
      const result = await checkPseudoAvailability(pseudo);
      setCheck(result);
    }, 350);
    return () => clearTimeout(t);
  }, [pseudo, again]);
  return check;
}
