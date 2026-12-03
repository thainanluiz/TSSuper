/**
 * The cases of the benchmark: what tests/bench/run.mjs measures on the build,
 * and what tests/bench/cases.test.ts runs once each against src, so a renamed
 * function or a changed parameter breaks npm test, not the next benchmark.
 *
 * A case is `{ name, group, fn, n, calls, native, async, call, check }`:
 * - name: unique and stable, the key of the case in the baseline files;
 * - fn: the function of the package it measures, or null for a native one;
 * - n: how many values one call works on (the array of a statistics case,
 *   the items of mapLimit), or null;
 * - calls: how many times one sample calls `call`. A call of nanoseconds is
 *   repeated, so the sample measures it and not the clock or the harness;
 * - native: the native case it is read against, or null;
 * - call(i): one call, i going from 0 to calls - 1 (a promise when async);
 * - check(value): whether a result of call is plausible, so a case that
 *   throws or works on the wrong data fails before it is measured.
 *
 * The data come from a fixed seed, so every run measures the same values.
 * Only the public API is measured, as a user calls it.
 */

/** The array lengths of the statistics cases. */
export const SIZES = [2, 100, 10_000, 1_000_000];

/** The largest size, whose cases take milliseconds per call. */
export const LARGE = 1_000_000;

/**
 * The case every run measures, to read the others against the machine's
 * speed: a for loop that adds 1e6 numbers. Not reduce: Node.js inlines its
 * callback or not depending on what ran before, so the same reduce took
 * 0.5 ms in one run and 7 ms in another, where the loop took 0.6 to 0.7 ms.
 */
export const ANCHOR = "for loop, prices, n=1000000";

/** The calls of one sample of a case that takes nanoseconds. */
const CALLS = 1000;

/** A Lehmer generator (MINSTD): the same numbers in every runtime. */
function lehmer(seed) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);

/** Within a relative 1e-9 of `expected`, which a naive formula computes. */
const near = (value, expected) =>
  isNumber(value) && Math.abs(value - expected) <= 1e-9 * Math.max(1, Math.abs(expected));

const naiveSum = (values) => values.reduce((total, value) => total + value, 0);

/** The naive sum the cases measure; used by them only, so its JIT state is theirs. */
function loopSum(values) {
  let total = 0;
  for (let i = 0; i < values.length; i++) total += values[i];
  return total;
}

function naiveMedian(values) {
  const sorted = Float64Array.from(values).sort();
  const above = Math.floor(sorted.length / 2);
  const below = sorted.length % 2 === 0 ? above - 1 : above;
  return (sorted[below] + sorted[above]) / 2;
}

/** The value of `compute()`, computed once, when first needed. */
function once(compute) {
  let done = false;
  let value;
  return () => {
    if (!done) {
      value = compute();
      done = true;
    }
    return value;
  };
}

/**
 * The cases for `library` (the namespaces of the package: the build or src),
 * and `dispose`, which cancels the timers the debounce and throttle cases
 * leave pending.
 */
export function defineCases({ math, async }) {
  const next = lehmer(37);
  // Prices with 2 decimal places, from 0 to 1000; the realistic case
  const prices = Array.from({ length: LARGE }, () => Math.round(next() * 100_000) / 100);
  // 16 to 17 significant digits, as Math.random() gives: the slowest for sumDecimal
  const digits = Array.from({ length: LARGE }, () => next());
  // Integers, which sumDecimal adds without reading their text
  const integers = Array.from({ length: LARGE }, () => Math.floor(next() * 1_000_000));
  // Amounts with 3 to 4 decimal places, for round
  const amounts = Array.from({ length: CALLS }, () => Math.round(next() * 10_000_000) / 10_000);
  const items = Array.from({ length: 10_000 }, (_, index) => index);

  const cases = [];
  const add = (spec) =>
    cases.push({ fn: null, n: null, calls: 1, native: null, async: false, ...spec });

  // The statistics, on prices of every size. One call on a short array takes
  // nanoseconds to microseconds, so it is repeated in each sample
  for (const n of SIZES) {
    const values = prices.slice(0, n);
    const calls = n <= 100 ? 100 : 1;
    const sum = once(() => naiveSum(values));
    const median = once(() => naiveMedian(values));
    const loop = `for loop, prices, n=${n}`;
    const sort = `sort, prices, n=${n}`;

    add({ name: loop, group: "statistics", n, calls, call: () => loopSum(values), check: (v) => near(v, sum()) });
    add({
      name: sort,
      group: "statistics",
      n,
      calls,
      call: () => Float64Array.from(values).sort()[0],
      check: isNumber,
    });
    for (const fn of ["sumDecimal", "sumBinary"]) {
      add({
        name: `${fn}, prices, n=${n}`,
        group: "statistics",
        fn,
        n,
        calls,
        native: loop,
        call: () => math[fn](values),
        check: (v) => near(v, sum()),
      });
    }
    for (const fn of ["meanDecimal", "meanBinary"]) {
      add({
        name: `${fn}, prices, n=${n}`,
        group: "statistics",
        fn,
        n,
        calls,
        native: loop,
        call: () => math[fn](values),
        check: (v) => near(v, sum() / n),
      });
    }
    // Even lengths, so medianDecimal adds the two middle values
    for (const fn of ["medianDecimal", "medianBinary"]) {
      add({
        name: `${fn}, prices, n=${n}`,
        group: "statistics",
        fn,
        n,
        calls,
        native: sort,
        call: () => math[fn](values),
        check: (v) => near(v, median()),
      });
    }
  }

  // The extremes of sumDecimal: the most digits, and the integers it adds
  // without reading their text
  for (const [label, values] of [
    ["17 digits", digits],
    ["integers", integers],
  ]) {
    const sum = once(() => naiveSum(values));
    add({
      name: `sumDecimal, ${label}, n=${LARGE}`,
      group: "statistics",
      fn: "sumDecimal",
      n: LARGE,
      native: ANCHOR,
      call: () => math.sumDecimal(values),
      check: (v) => near(v, sum()),
    });
  }

  // reduce, as most code adds numbers. Its time on Node.js depends on whether
  // the callback was inlined (see ANCHOR), so it is only for information
  {
    const sum = once(() => naiveSum(prices));
    add({
      name: `reduce, prices, n=${LARGE}`,
      group: "statistics",
      n: LARGE,
      call: () => prices.reduce((total, value) => total + value, 0),
      check: (v) => near(v, sum()),
    });
  }

  // The exact sum of the runtime, where it has one (Bun; not Node.js 26)
  if (typeof Math.sumPrecise === "function") {
    const sum = once(() => naiveSum(prices));
    add({
      name: `Math.sumPrecise, prices, n=${LARGE}`,
      group: "statistics",
      n: LARGE,
      call: () => Math.sumPrecise(prices),
      check: (v) => near(v, sum()),
    });
  }

  // One call each, repeated CALLS times in a sample
  const die = (v) => Number.isInteger(v) && v >= 1 && v <= 6;
  const word = new Uint32Array(1);
  add({ name: "Math.random", group: "per call", calls: CALLS, call: () => 1 + Math.floor(Math.random() * 6), check: die });
  add({
    name: "randomInt",
    group: "per call",
    fn: "randomInt",
    calls: CALLS,
    native: "Math.random",
    call: () => math.randomInt({ min: 1, max: 6 }),
    check: die,
  });
  add({
    name: "crypto.getRandomValues",
    group: "per call",
    calls: CALLS,
    call: () => globalThis.crypto.getRandomValues(word)[0],
    check: isNumber,
  });
  add({
    name: "secureRandomInt",
    group: "per call",
    fn: "secureRandomInt",
    calls: CALLS,
    native: "crypto.getRandomValues",
    call: () => math.secureRandomInt({ min: 1, max: 6 }),
    check: die,
  });
  // Off by up to half a cent, as rounding to 2 places is
  const rounded = (i) => (v) => isNumber(v) && Math.abs(v - amounts[i]) <= 0.005 + 1e-9;
  add({
    name: "Math.round(x * 100) / 100",
    group: "per call",
    calls: CALLS,
    call: (i) => Math.round(amounts[i] * 100) / 100,
    check: rounded(0),
  });
  add({
    name: "round, 2 places",
    group: "per call",
    fn: "round",
    calls: CALLS,
    native: "Math.round(x * 100) / 100",
    call: (i) => math.round(amounts[i], { decimalPlaces: 2 }),
    check: rounded(0),
  });
  // A call of debounce or throttle reads the clock and keeps its arguments;
  // the callback runs later, on a timer that dispose() cancels
  const debounced = async.debounce({ callback: () => {}, ms: 1000 });
  const throttled = async.throttle({ callback: () => {}, ms: 1000 });
  add({ name: "Date.now", group: "per call", calls: CALLS, call: () => Date.now(), check: isNumber });
  add({
    name: "debounce, a call",
    group: "per call",
    fn: "debounce",
    calls: CALLS,
    native: "Date.now",
    call: (i) => debounced(i),
    check: (v) => v === undefined,
  });
  add({
    name: "throttle, a call",
    group: "per call",
    fn: "throttle",
    calls: CALLS,
    native: "Date.now",
    call: (i) => throttled(i),
    check: (v) => v === undefined,
  });

  // What mapLimit and retry add to the work they run
  const doubled = (v) =>
    Array.isArray(v) && v.length === items.length && v[items.length - 1] === 2 * (items.length - 1);
  add({
    name: `Promise.all, ${items.length} items`,
    group: "async",
    n: items.length,
    async: true,
    call: () => Promise.all(items.map(async (item) => item * 2)),
    check: doubled,
  });
  add({
    name: `mapLimit, ${items.length} items, concurrency 10`,
    group: "async",
    fn: "mapLimit",
    n: items.length,
    native: `Promise.all, ${items.length} items`,
    async: true,
    call: () => async.mapLimit({ items, callback: (item) => item * 2, concurrency: 10 }),
    check: doubled,
  });
  const one = async () => 1;
  add({ name: "await, a call", group: "async", calls: CALLS, async: true, call: () => one(), check: (v) => v === 1 });
  add({
    name: "retry, first attempt",
    group: "async",
    fn: "retry",
    calls: CALLS,
    native: "await, a call",
    async: true,
    call: () => async.retry(() => 1),
    check: (v) => v === 1,
  });

  return {
    cases,
    dispose: () => {
      debounced.cancel();
      throttled.cancel();
    },
  };
}
