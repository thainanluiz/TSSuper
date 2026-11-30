/**
 * A seeded generator of unsigned 32-bit integers (SplitMix32). The same seed
 * always gives the same sequence, so a test that samples many inputs is
 * still deterministic: it cannot pass on one run and fail on the next.
 */
export function seeded(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x9e3779b9) | 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
    return (z ^ (z >>> 16)) >>> 0;
  };
}
