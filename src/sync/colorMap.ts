import { PAL } from "../lib/palette";

/** Google Calendar event palette (colorId -> hex). */
const GOOGLE_EVENT_COLORS: Record<string, string> = {
  "1": "#7986cb", // Lavender
  "2": "#33b679", // Sage
  "3": "#8e24aa", // Grape
  "4": "#e67c73", // Flamingo
  "5": "#f6c026", // Banana
  "6": "#f5511d", // Tangerine
  "7": "#039be5", // Peacock
  "8": "#616161", // Graphite
  "9": "#3f51b5", // Blueberry
  "10": "#0b8043", // Basil
  "11": "#d60000", // Tomato
};

function dist(a: string, b: string): number {
  const p = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  const [r1, g1, b1] = [p(a, 1), p(a, 3), p(a, 5)];
  const [r2, g2, b2] = [p(b, 1), p(b, 3), p(b, 5)];
  return (r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2;
}

/** Our palette index -> nearest Google colorId. */
export function toGoogleColorId(palIndex: number): string {
  const hex = PAL[((palIndex % PAL.length) + PAL.length) % PAL.length].dot;
  let best = "1";
  let bestD = Infinity;
  for (const [id, g] of Object.entries(GOOGLE_EVENT_COLORS)) {
    const d = dist(hex, g);
    if (d < bestD) { bestD = d; best = id; }
  }
  return best;
}

/** Any "#rrggbb" hex -> nearest palette index. */
export function nearestPal(hex: string): number {
  let best = 0;
  let bestD = Infinity;
  PAL.forEach((p, i) => {
    const d = dist(p.dot, hex);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

/** Google colorId -> nearest palette index (fallback 0). */
export function fromGoogleColorId(colorId: string | undefined): number {
  if (!colorId || !GOOGLE_EVENT_COLORS[colorId]) return 0;
  return nearestPal(GOOGLE_EVENT_COLORS[colorId]);
}
