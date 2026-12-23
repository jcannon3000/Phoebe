import { useEffect, useState } from "react";

/**
 * True once `ready`, or once `ms` has gone by, and then for good.
 *
 * What a page's cascade waits on (owner, 2026-12-23: "make sure that all the
 * Sunday cards cascade, all the podcast cards cascade"): cards whose words come
 * from the server arrived after the cascade had played, and just appeared. The
 * limit is there so a slow or missing connection never leaves the page empty.
 */
export function useReadyOrWaited(ready: boolean, ms = 1200): boolean {
  const [open, setOpen] = useState(ready);
  useEffect(() => {
    if (open) return;
    if (ready) { setOpen(true); return; }
    const t = window.setTimeout(() => setOpen(true), ms);
    return () => window.clearTimeout(t);
  }, [open, ready, ms]);
  return open || ready;
}
