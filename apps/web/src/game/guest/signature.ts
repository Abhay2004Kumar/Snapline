export type Surface = "wood" | "brass";
export type Signature = { taps: Surface[]; spacing: number[] };
export const emptyKnock = (): Signature => ({ taps: [], spacing: [] });

export function tap(pattern: Signature, surface: Surface, elapsed: number): Signature {
  if (pattern.taps.length >= 4) return pattern;
  const interval = Math.max(15, Math.min(72, Math.round(elapsed)));
  return {
    taps: [...pattern.taps, surface],
    spacing: pattern.taps.length ? [...pattern.spacing, interval] : [],
  };
}

export function beats(pattern: Signature, paced = false) {
  let tick = 0;
  return pattern.taps.map((surface, i) => {
    if (i) tick += paced ? 36 : pattern.spacing[i-1];
    return { surface, tick };
  });
}

export function isSignature(value: unknown): value is Signature {
  const s = value as Signature | null;
  return !!s && Array.isArray(s.taps) && s.taps.length === 4 &&
    s.taps.every(x=>x==="wood" || x==="brass") &&
    Array.isArray(s.spacing) && s.spacing.length === 3 &&
    s.spacing.every(t=>Number.isInteger(t) && t>=15 && t<=72);
}
