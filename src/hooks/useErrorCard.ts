import { useEffect, useState, type RefObject } from "react";

/** How long typing has to pause before the card appears */
const DELAY = 600;

/**
 * Whether to show the error card: at once after a paste or a loaded file, after a pause while
 * typing, and gone as soon as the input is fine again.
 */
export function useErrorCard(failed: boolean, input: string, typed: RefObject<boolean>) {
  const [open, setOpen] = useState(false);
  if (open && !failed) setOpen(false);
  useEffect(() => {
    if (!failed) return;
    const timer = setTimeout(() => setOpen(true), typed.current ? DELAY : 0);
    return () => clearTimeout(timer);
  }, [failed, input, typed]);
  return open && failed;
}
