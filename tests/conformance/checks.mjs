/**
 * Conformance checks: the built package behaves the same on every runtime it
 * promises to support. The Node.js suite (tests/**) proves the behavior with
 * fake timers and every edge case; this file checks, on each runtime, a valid
 * call and an error of each function, plus what differs between runtimes:
 * real timers, AbortController and AbortSignal.timeout, crypto, the signal
 * given to the work (taken by the runtime's own fetch), the order of timers
 * of the same delay, and the exact sum and mean.
 *
 * Web APIs only (no node:*), so the same file runs on Node.js, Bun, Deno and
 * in browsers. run.mjs installs the packed package in a temporary project and
 * runs it there through entry.mjs (import) and entry.cjs (require).
 */

// The functions of each module, as the root and each subpath export them.
// A new module or function goes here too (and in tests/index.test.ts and
// tests/smoke/smoke.mjs)
export const MODULES = {
  async: ["mapLimit", "retry", "timeout"],
  delay: ["fixedDelay", "fixedRepeater", "sleep"],
  math: [
    "clamp",
    "formatNumber",
    "mean",
    "meanBinary",
    "meanDecimal",
    "median",
    "medianBinary",
    "medianDecimal",
    "randomFloat",
    "randomInt",
    "round",
    "secureRandomInt",
    "sum",
    "sumBinary",
    "sumDecimal",
  ],
};

class Failure extends Error {}
const fail = (message) => {
  throw new Failure(message);
};
const show = (value) => (typeof value === "string" ? JSON.stringify(value) : String(value));
const equal = (actual, expected, what) => {
  if (!Object.is(actual, expected)) fail(`${what}: got ${show(actual)}, expected ${show(expected)}`);
};
const ok = (condition, what) => {
  if (!condition) fail(what);
};
const throws = (fn, name, message) => {
  try {
    fn();
  } catch (error) {
    equal(error?.name, name, "error name");
    equal(error?.message, message, "error message");
    return;
  }
  fail(`no error, expected ${name}: ${message}`);
};
// The handler is attached at once: Node.js, Bun and Deno end the process on a
// rejection nobody handles
const rejects = async (promise, test, what) => {
  try {
    await promise;
  } catch (error) {
    test(error);
    return;
  }
  fail(`${what}: resolved, expected a rejection`);
};
const later = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A timer fired early or very late would break delay. The upper bound is
// loose on purpose, for slow CI machines. The lower one allows 3 ms: Firefox
// reduces the precision of its clock on purpose (against timing attacks and
// fingerprinting), so a timer measured with Date.now() can look up to 2 ms
// early, even a plain setTimeout. A timer that fires at once, at half its
// time or in the wrong unit still fails. No delay below 5 ms: browsers round
// nested timers up to 4 ms
const EARLY = 3;
const SLACK = 1000;
const within = (elapsed, ms, what) =>
  ok(elapsed >= ms - EARLY && elapsed < ms + SLACK, `${what}: took ${elapsed} ms for ${ms} ms`);
// The timers of an abort are long, so one left behind keeps the process (and
// the test) running and shows
const LONG = 60_000;

// The checks of an exact binary sum, rounded once, for the function `name`
function binarySum(name) {
  return ({ root: { math } }) => {
    const sum = math[name];
    equal(sum([0.1, 0.2, 0.3]), 0.6, name);
    // Negatives that cancel. Math.sumPrecise gets these wrong on Bun (by one
    // ulp and more), so this fails if the sum ever relies on it
    equal(sum([-0.1, 0.3, -0.2]), -(2 ** -55), `${name} with negatives`);
    equal(sum([-1.5]), -1.5, `${name} of one negative`);
    equal(sum([1e308, 1e308, -1e308]), 1e308, `${name} past the largest number`);
    throws(() => sum([1, Number.NaN]), "RangeError", "values[1] must be a finite number");
  };
}

// The checks of an exact binary mean and median, for the functions named
function binaryMeanAndMedian(meanName, medianName) {
  return ({ root: { math } }) => {
    const mean = math[meanName];
    const median = math[medianName];
    equal(mean([0.1, 0.2, 0.3]), 0.2, meanName);
    // These go through the BigInt and DataView.getBigUint64 path of the mean
    const max = Number.MAX_VALUE;
    equal(mean([max, max, max, max, max]), max, `${meanName} of 5 times the largest number`);
    equal(mean([5e-324, 5e-324, 0]), 5e-324, `${meanName} of the smallest numbers`);
    const values = [10, 9, 1, 2];
    equal(median(values), 5.5, medianName);
    equal(values.join(), "10,9,1,2", `${medianName} leaves the array alone`);
    equal(median([max, max]), max, `${medianName} of the largest numbers`);
    throws(() => mean([]), "RangeError", "values must be a non-empty array");
  };
}

export const CHECKS = {
  "the root and each subpath export the same functions": ({ root, subpaths }) => {
    equal(Object.keys(root).sort().join(), Object.keys(MODULES).sort().join(), "modules of the root");
    for (const [module, names] of Object.entries(MODULES)) {
      equal(Object.keys(root[module]).sort().join(), [...names].sort().join(), `functions of ${module}`);
      equal(Object.keys(subpaths[module]).sort().join(), [...names].sort().join(), `functions of /${module}`);
      for (const name of names) {
        equal(typeof root[module][name], "function", `${module}.${name}`);
        equal(subpaths[module][name], root[module][name], `/${module} and the root give the same ${name}`);
      }
    }
  },

  // math: one call and one error each, with the runtime's Math.random and crypto
  "math.clamp": ({ root: { math } }) => {
    equal(math.clamp(150, { min: 0, max: 100 }), 100, "clamp");
    throws(() => math.clamp(Number.NaN, { min: 0, max: 1 }), "RangeError", "value must be a number (not NaN)");
  },
  "math.round and math.formatNumber": ({ root: { math } }) => {
    equal(math.round(1.005, { decimalPlaces: 2 }), 1.01, "round(1.005)");
    equal(math.round(-2.5), -3, "round(-2.5)");
    equal(math.formatNumber({ number: 1.005, decimalPlaces: 2 }), 1.01, "formatNumber");
    throws(() => math.round(1, { decimalPlaces: 101 }), "RangeError", "decimalPlaces must be an integer (between 0 and 100)");
  },
  // sum and sumBinary (which replaces it in 0.3.0) take the same checks
  "math.sum: the exact sum, rounded once": binarySum("sum"),
  "math.sumBinary: the exact sum, rounded once": binarySum("sumBinary"),
  "math.mean and math.median": binaryMeanAndMedian("mean", "median"),
  "math.meanBinary and math.medianBinary": binaryMeanAndMedian("meanBinary", "medianBinary"),
  // The decimal forms read String(x) of the runtime and add in BigInt
  "math.sumDecimal and math.meanDecimal: the decimal values, rounded once": ({ root: { math } }) => {
    const max = Number.MAX_VALUE;
    equal(math.sumDecimal([0.1, 0.2]), 0.3, "sumDecimal");
    equal(math.sumDecimal([0.1, 0.2, -0.3]), 0, "sumDecimal of an exact zero, never -0");
    equal(math.sumDecimal([max, 1e292]), max, "sumDecimal below the limit (MAX_VALUE prints below its binary value)");
    equal(math.sumDecimal([2 ** 53, 0.1, 0.9]), 2 ** 53, "sumDecimal of a decimal tie");
    equal(math.sumDecimal([2 ** 53, 1, 1e-22]), 2 ** 53 + 2, "sumDecimal just past a tie, beyond 20 digits");
    equal(math.sumDecimal([1e308, 5e-324]), 1e308, "sumDecimal at both ends of the scale");
    equal(math.meanDecimal([0.1, 0.2]), 0.15, "meanDecimal");
    equal(math.meanDecimal([0.1, 0.2, 0.4]), 0.23333333333333334, "meanDecimal that doesn't end in decimal");
    equal(math.meanDecimal([5e-324, 0]), 5e-324, "meanDecimal of the smallest number");
    equal(math.meanDecimal([max, max, max, max, max]), max, "meanDecimal of 5 times the largest number");
    throws(() => math.sumDecimal(new Set([1])), "TypeError", "values must be an array");
    throws(() => math.meanDecimal([]), "RangeError", "values must be a non-empty array");
  },
  "math.medianDecimal: the decimal midpoint, rounded once": ({ root: { math } }) => {
    const values = [0.2, 0.1];
    equal(math.medianDecimal(values), 0.15, "medianDecimal");
    equal(values.join(), "0.2,0.1", "medianDecimal leaves the array alone");
    equal(math.medianDecimal([0.3, 0.1, 0.2]), 0.2, "medianDecimal of an odd count");
    equal(math.medianDecimal([0, 5e-324]), 5e-324, "medianDecimal of the smallest number");
    equal(math.medianDecimal([Number.MAX_VALUE, Number.MAX_VALUE]), Number.MAX_VALUE, "medianDecimal of the largest numbers");
    throws(() => math.medianDecimal([]), "RangeError", "values must be a non-empty array");
  },
  "math.randomInt and math.randomFloat": ({ root: { math } }) => {
    for (let i = 0; i < 1000; i++) {
      const roll = math.randomInt({ min: 1, max: 6 });
      ok(Number.isInteger(roll) && roll >= 1 && roll <= 6, `randomInt gave ${roll}`);
      const unit = math.randomFloat();
      ok(unit >= 0 && unit < 1, `randomFloat gave ${unit}`);
    }
    throws(() => math.randomInt({ min: 15 }), "RangeError", "min must be less than or equal to max (max defaults to 10)");
  },
  "math.secureRandomInt with the runtime's crypto": ({ root: { math } }) => {
    // Taken out of the namespace on purpose: it must call
    // globalThis.crypto.getRandomValues as a method, or Bun and browsers throw
    const { secureRandomInt } = math;
    const seen = new Set();
    for (let i = 0; i < 1000; i++) {
      const die = secureRandomInt({ min: 1, max: 6 });
      ok(Number.isInteger(die) && die >= 1 && die <= 6, `secureRandomInt gave ${die}`);
      seen.add(die);
    }
    equal(seen.size, 6, "faces seen in 1000 rolls");
    const wide = secureRandomInt({ min: 0, max: Number.MAX_SAFE_INTEGER });
    ok(Number.isSafeInteger(wide) && wide >= 0, `over 53 bits it gave ${wide}`);
    throws(
      () => secureRandomInt({ min: 2.5 }),
      "RangeError",
      "min must be a safe integer (between -9007199254740991 and 9007199254740991)"
    );
  },

  // delay: real timers, aborts, AbortSignal.timeout
  "delay.sleep": async ({ root: { delay } }) => {
    const start = Date.now();
    equal(await delay.sleep(20), undefined, "sleep resolves with");
    within(Date.now() - start, 20, "sleep(20)");
    throws(() => delay.sleep(0), "RangeError", "ms must be a positive number (at most 2147483647)");
  },
  "delay.fixedDelay": async ({ root: { delay } }) => {
    within(await delay.fixedDelay({ ms: 20, returnElapsed: true }).promise, 20, "fixedDelay elapsed");
    within(await delay.fixedDelay({ ms: LONG, breakAt: 20, returnElapsed: true }).promise, 20, "breakAt");
    const { promise, cancel } = delay.fixedDelay({ ms: LONG, returnElapsed: true });
    await later(20);
    cancel();
    within(await promise, 20, "cancel");
  },
  "delay.fixedRepeater": async ({ root: { delay } }) => {
    const starts = [];
    const count = await delay.fixedRepeater({ callback: () => void starts.push(Date.now()), ms: 15, times: 3 }).promise;
    equal(count, 3, "calls");
    for (let i = 1; i < starts.length; i++) within(starts[i] - starts[i - 1], 15, `gap ${i}`);
  },
  "delay: an abort with an AbortController": async ({ root: { delay } }) => {
    const controller = new AbortController();
    const reason = new Error("stopped");
    const start = Date.now();
    const waiting = delay.sleep(LONG, { signal: controller.signal });
    setTimeout(() => controller.abort(reason), 20);
    await rejects(waiting, (error) => equal(error, reason, "rejects with the reason"), "sleep");
    within(Date.now() - start, 20, "abort");
    // Already aborted: rejects at once, with the same reason
    await rejects(
      delay.fixedDelay({ ms: LONG, signal: controller.signal }).promise,
      (error) => equal(error, reason, "reason"),
      "fixedDelay"
    );
    // abort() without a reason: the runtime's own AbortError
    const plain = new AbortController();
    const stopped = delay.fixedRepeater({ callback: () => {}, ms: LONG, times: 2, signal: plain.signal }).promise;
    plain.abort();
    await rejects(
      stopped,
      (error) => {
        equal(error, plain.signal.reason, "the runtime's reason");
        equal(error?.name, "AbortError", "name");
      },
      "fixedRepeater"
    );
  },
  "delay: AbortSignal.timeout": async ({ root: { delay } }) => {
    const start = Date.now();
    await rejects(
      delay.sleep(LONG, { signal: AbortSignal.timeout(30) }),
      (error) => equal(error?.name, "TimeoutError", "the reason of AbortSignal.timeout"),
      "sleep"
    );
    within(Date.now() - start, 30, "AbortSignal.timeout(30)");
  },
  "delay: a signal without a reason": async ({ root: { delay } }) => {
    const old = { aborted: true, addEventListener() {}, removeEventListener() {} };
    await rejects(
      delay.sleep(1, { signal: old }),
      (error) => {
        equal(error?.name, "AbortError", "name");
        equal(error?.message, "This operation was aborted", "message");
      },
      "sleep"
    );
  },

  // async: the signal given to the work is the runtime's own AbortSignal
  "async.retry": async ({ root: { async } }) => {
    const value = await async.retry(
      async (attempt, signal) => {
        ok(signal instanceof AbortSignal, "fn gets an AbortSignal of the runtime");
        if (attempt < 3) throw new Error("not yet");
        // The runtime's fetch takes the signal (a data: URL, so no network)
        return (await fetch("data:text/plain,done", { signal })).text();
      },
      { attempts: 3, delay: 5 }
    );
    equal(value, "done", "retry");
    let fnSignal;
    await rejects(
      async.retry(
        (attempt, signal) => {
          fnSignal = signal;
          throw new Error("fails");
        },
        { delay: LONG, signal: AbortSignal.timeout(30) }
      ),
      (error) => {
        equal(error?.name, "TimeoutError", "an outer AbortSignal.timeout");
        equal(fnSignal.reason, error, "fn's signal gets the same reason");
      },
      "retry"
    );
    throws(() => async.retry("not a function"), "TypeError", "fn must be a function");
  },
  "async.timeout": async ({ root: { async } }) => {
    const response = await async.timeout({ task: (signal) => fetch("data:text/plain,in%20time", { signal }), ms: 5000 });
    equal(await response.text(), "in time", "a fetch in time");
    let taskSignal;
    await rejects(
      async.timeout({
        task: (signal) => {
          taskSignal = signal;
          return new Promise(() => {});
        },
        ms: 20,
      }),
      (error) => {
        equal(error?.name, "TimeoutError", "name");
        equal(error?.message, "This operation timed out after 20 ms", "message");
        equal(taskSignal.reason, error, "the task's signal gets the error");
        ok(taskSignal instanceof AbortSignal, "the task gets an AbortSignal of the runtime");
      },
      "timeout"
    );
    throws(() => async.timeout({ task: Promise.resolve(1), ms: 100 }), "TypeError", "task must be a function");
  },
  "async.timeout: a task whose own timer has the same ms loses": async ({ root: { async } }) => {
    // The timer of timeout starts first, and timers of the same delay fire in
    // the order they were set (as its documentation says)
    for (const ms of [1, 10, 50]) {
      await rejects(
        async.timeout({ task: () => new Promise((resolve) => setTimeout(() => resolve("late"), ms)), ms }),
        (error) => equal(error?.name, "TimeoutError", `ms ${ms}`),
        `timeout with ms ${ms}`
      );
    }
  },
  "async.mapLimit": async ({ root: { async } }) => {
    let running = 0;
    let most = 0;
    const results = await async.mapLimit({
      items: [30, 10, 20, 5, 15],
      callback: async (ms, index, signal) => {
        ok(signal instanceof AbortSignal, "the callback gets an AbortSignal of the runtime");
        running++;
        most = Math.max(most, running);
        await later(ms);
        running--;
        return index * 2;
      },
      concurrency: 2,
    });
    equal(results.join(), "0,2,4,6,8", "results in the order of the items");
    equal(most, 2, "most at once");
    const broken = new Error("broken");
    let callbackSignal;
    await rejects(
      async.mapLimit({
        items: [1, 2, 3],
        callback: (item, index, signal) => {
          callbackSignal = signal;
          return item === 2 ? Promise.reject(broken) : new Promise(() => {});
        },
        concurrency: 3,
      }),
      (error) => {
        equal(error, broken, "the first failure");
        equal(callbackSignal.reason, broken, "the callbacks' signal gets it");
      },
      "mapLimit"
    );
    throws(
      () => async.mapLimit({ items: new Set([1]), callback: () => 1, concurrency: 1 }),
      "TypeError",
      "items must be an array"
    );
  },
};

/**
 * Runs every check, in order. `root` is the package, `subpaths` the module of
 * each subpath. Returns [{ name, ok, error?, ms }].
 */
export async function run(root, subpaths) {
  const results = [];
  for (const [name, check] of Object.entries(CHECKS)) {
    const start = Date.now();
    try {
      await check({ root, subpaths });
      results.push({ name, ok: true, ms: Date.now() - start });
    } catch (error) {
      const message = error instanceof Failure ? error.message : `${error?.name}: ${error?.message}`;
      results.push({ name, ok: false, error: message, ms: Date.now() - start });
    }
  }
  return results;
}

/** The runtime this runs on, with its version. */
export function runtime() {
  if (typeof Deno !== "undefined") return `Deno ${Deno.version.deno}`;
  if (typeof Bun !== "undefined") return `Bun ${Bun.version}`;
  if (typeof process !== "undefined" && process.versions?.node) return `Node.js ${process.versions.node}`;
  return navigator.userAgent;
}

/** Prints the results, one line per check, and returns how many failed. */
export function report(results, build) {
  for (const result of results) {
    console.log(`${result.ok ? "  ok  " : "  FAIL"} ${result.name} (${result.ms} ms)`);
    if (!result.ok) console.log(`         ${result.error}`);
  }
  const failed = results.filter((result) => !result.ok).length;
  console.log(`${runtime()}, ${build}: ${results.length - failed} passed, ${failed} failed`);
  return failed;
}
