// Opening a saint's life, in one tap (owner, 2026-12-09: "When you go to a feast
// day, we want to really simplify … have it just go straight to the life. Then
// when I hit done, and then hit amen, have it just go to the home screen").
//
// Called from the tap itself, so the web's popup blocker sees a real gesture; the
// saints page underneath is already on the closing prayer when the reader is shut.

import type { Commemoration } from "@/lib/commemorations";
import { markSaintRead } from "@/lib/saintsRead";
import { markHagiographyRead } from "@/lib/cacReadState";
import { openExternal } from "@/lib/openExternal";

let last: { id: string; at: number } | null = null;

/** True if this life was opened a moment ago — the page's ?d= arrival must not
 *  open a second reader over the one the tap just opened. */
export function justOpenedLife(id: string): boolean {
  return !!last && last.id === id && Date.now() - last.at < 3000;
}

export function openLife(c: Commemoration): void {
  const id = `${c.month}-${c.day}`;
  last = { id, at: Date.now() };
  markSaintRead({ id, name: c.name, when: c.when });
  // The day's practice only for the DAY'S life (owner, 2026-09-29: reading a
  // different one must not tick today's card).
  const now = new Date();
  if (c.month === now.getMonth() + 1 && c.day === now.getDate()) markHagiographyRead();
  void openExternal(c.url, { reader: true });
}
