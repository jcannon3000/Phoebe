// The quotes on the Psalms splash (owner, 2026-12-16: "the quotes from
// Dietrich Bonhoeffer and Dorothy Day on the Psalms … put that on the splash
// screen"). One a day, chosen by the date, so the app's route splash
// (RouteFallback) and the page's own splash show the SAME words and the hand-
// off between them is invisible. Short, attributed lines only.
export const PSALM_QUOTES: Array<{ text: string; author: string }> = [
  { text: "My strength returns to me with my cup of coffee and the reading of the psalms.", author: "Dorothy Day" },
  { text: "The Psalter is the prayer book of Jesus Christ in the truest sense of the word.", author: "Dietrich Bonhoeffer" },
  { text: "In the Psalter you learn about yourself. You find depicted in it all the movements of your soul.", author: "Athanasius" },
];

export function psalmQuoteForToday(d = new Date()): { text: string; author: string } {
  const day = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86_400_000);
  return PSALM_QUOTES[((day % PSALM_QUOTES.length) + PSALM_QUOTES.length) % PSALM_QUOTES.length]!;
}
