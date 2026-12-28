/**
 * Deterministic Mulberry32 PRNG for reproducible spatial permutation tests.
 */
export function createSpatialRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * In-place Fisher-Yates shuffle on a numeric array using a seeded RNG.
 */
export function shuffleInPlace(arr: number[], rng: () => number): number[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Computes pseudo p-value (k + 1) / (M + 1), strictly preventing zero p-values.
 */
export function computePseudoPValue(
  observed: number,
  simulated: number[],
  tail: 'two-sided' | 'greater' | 'less' = 'two-sided'
): number {
  const m = simulated.length;
  if (m === 0) return 1;
  let extreme = 0;
  if (tail === 'two-sided') {
    const absObs = Math.abs(observed);
    for (let i = 0; i < m; i++) {
      if (Math.abs(simulated[i]) >= absObs - 1e-12) extreme++;
    }
  } else if (tail === 'greater') {
    for (let i = 0; i < m; i++) {
      if (simulated[i] >= observed - 1e-12) extreme++;
    }
  } else {
    for (let i = 0; i < m; i++) {
      if (simulated[i] <= observed + 1e-12) extreme++;
    }
  }
  return Number(((extreme + 1) / (m + 1)).toFixed(6));
}

/**
 * Benjamini-Hochberg (1995) step-up FDR adjustment for multiple local hypothesis tests.
 */
export function benjaminiHochbergAdjust(pValues: number[]): number[] {
  const n = pValues.length;
  if (n === 0) return [];
  const indexed = pValues.map((p, idx) => ({ p, idx })).sort((a, b) => a.p - b.p);
  const adjusted = new Array<number>(n);

  let runningMin = 1;
  for (let rank = n; rank >= 1; rank--) {
    const item = indexed[rank - 1];
    const rawAdj = (item.p * n) / rank;
    runningMin = Math.min(runningMin, rawAdj);
    adjusted[item.idx] = Number(Math.min(1, Math.max(0, runningMin)).toFixed(6));
  }
  return adjusted;
}
