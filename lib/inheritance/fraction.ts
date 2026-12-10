// Exact fractions for inheritance shares. Denominators stay small (counts of heirs times 24),
// so plain safe integers are enough.

export type Frac = { n: number; d: number };

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1;
}

export function frac(n: number, d = 1): Frac {
  if (d === 0) throw new Error("Zero denominator");
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}

export const ZERO = frac(0);
export const ONE = frac(1);

export const add = (a: Frac, b: Frac) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Frac, b: Frac) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Frac, b: Frac) => frac(a.n * b.n, a.d * b.d);
export const div = (a: Frac, b: Frac) => frac(a.n * b.d, a.d * b.n);
export const cmp = (a: Frac, b: Frac) => a.n * b.d - b.n * a.d;
export const isZero = (a: Frac) => a.n === 0;
export const toNumber = (a: Frac) => a.n / a.d;
export const sum = (list: Frac[]) => list.reduce(add, ZERO);
export const fracText = (a: Frac) => (a.d === 1 ? String(a.n) : `${a.n}/${a.d}`);
export const eq = (a: Frac, b: Frac) => cmp(a, b) === 0;
