/**
 * Conformance checks: the built package behaves the same on every runtime it
 * promises to support. The Node.js suite (tests/**) proves the behavior with
 * fake timers and every edge case; this file checks, on each runtime, a valid
 * call and an error of each function, plus what differs between runtimes:
 * real timers, AbortController and AbortSignal.timeout, crypto, the signal
 * given to the work (taken by the runtime's own fetch), the order of timers
 * of the same delay, the clock of a busy loop, an exception that no code can
 * catch, the exact sum and mean, and the objects the guards inspect (module
 * namespaces, proxies, and in browsers the objects of an iframe and
 * document.all).
 *
 * Web APIs only (no node:*), so the same file runs on Node.js, Bun, Deno and
 * in browsers. run.mjs installs the packed package in a temporary project and
 * runs it there through entry.mjs (import) and entry.cjs (require).
 */

// The functions of each module, as the root and each subpath export them.
// A new module or function goes here too (and in tests/index.test.ts and
// tests/smoke/smoke.mjs)
export const MODULES = {
  async: ["debounce", "mapLimit", "retry", "throttle", "timeout"],
  delay: ["fixedDelay", "fixedRepeater", "sleep"],
  is: ["assert", "isArray", "isDefined", "isNonNullable", "isPlainObject"],
  math: [
    "clamp",
    "formatNumber",
    "meanBinary",
    "meanDecimal",
    "medianBinary",
    "medianDecimal",
    "randomFloat",
    "randomInt",
    "round",
    "secureRandomInt",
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

// An error thrown in a timer is an uncaught exception, which ends Node.js,
// Bun and Deno unless something catches it, each runtime with its own hook:
// Node.js and Bun with the process (Bun does not fire the error event of
// globalThis), Deno and the browsers with the error event, whose default the
// listener prevents. Returns a function that removes the listener
const catchUncaught = (handler) => {
  if (typeof Deno === "undefined" && typeof process !== "undefined" && typeof process.on === "function") {
    process.on("uncaughtException", handler);
    return () => process.off("uncaughtException", handler);
  }
  const listener = (event) => {
    event.preventDefault();
    handler(event.error);
  };
  globalThis.addEventListener("error", listener);
  return () => globalThis.removeEventListener("error", listener);
};
// What fn throws, or undefined
const thrownBy = (fn) => {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
};

// A busy machine can stop the process for tens of ms at any point, so the
// checks of debounce and throttle don't count on the calls coming when
// planned. A check of planned calls measures when they came; if the machine
// broke the plan, that attempt proves nothing and is made again, up to
// ATTEMPTS times. The plan returns false when it measured that. The pause
// before each new attempt doubles, from 100 ms, so the attempts spread over
// about 1.5 s instead of falling in the same busy moment
const ATTEMPTS = 5;
const attempt = async (what, plan) => {
  for (let i = 0; i < ATTEMPTS; i++) {
    if (i > 0) await later(100 * 2 ** (i - 1));
    if (await plan()) return;
  }
  fail(`${what}: the machine stopped the process in the middle of each of ${ATTEMPTS} attempts`);
};
// A busy loop, where no timer can fire: calls limited(1), limited(2), …
// until its callback has added `count` runs to `runs`, then once more, and
// returns the number of that last call. It goes on for as long as that takes,
// so a stop of the process costs time, not runs; only a function that never
// runs in a call reaches BUSY_LIMIT. Each run made in a call gets `called`,
// the time of that call, and `before`, the time of the call before it, both
// read before the call
const BUSY_LIMIT = 5000;
const busyLoop = (limited, runs, count) => {
  const begin = Date.now();
  let before = begin;
  let calls = 0;
  const call = () => {
    const now = Date.now();
    const ran = runs.length;
    limited(++calls);
    if (runs.length > ran) Object.assign(runs[ran], { called: now, before });
    before = now;
  };
  while (runs.length < count && before - begin < BUSY_LIMIT) call();
  ok(runs.length >= count, `${runs.length} runs in a busy loop of ${BUSY_LIMIT} ms, expected ${count}`);
  call();
  return calls;
};
// The runs of a busy loop come every `every` ms: each at least that long
// after the call that made the one before, and each one made in a call at
// the first call that found the time up, so the call before it came less
// than `every` ms after the run before. Unlike the number of runs in a loop
// of fixed length, this doesn't depend on how often the machine stops the
// process. The function reads the clock before the callback does, and the
// process can stop between the two (the loop makes garbage, so a pause of
// the garbage collector is likely): each bound takes the reading that such a
// stop can only make looser, never one that could make it fail
const checkRuns = (runs, every, what) => {
  for (let i = 1; i < runs.length; i++) {
    const gap = runs[i].at - runs[i - 1].called;
    ok(gap >= every - EARLY, `${what}: run ${i} came ${gap} ms after the call of the run before, with ${every} ms`);
    if (runs[i].before === undefined) continue;
    const missed = runs[i].before - runs[i - 1].at;
    ok(missed < every + EARLY, `${what}: run ${i} came late: a call ${missed} ms after the run before didn't run`);
  }
};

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
    throws(() => math.formatNumber({ number: 1, decimalPlaces: 101 }), "RangeError", "decimalPlaces must be at most 100");
  },
  "math.sumBinary: the exact sum, rounded once": ({ root: { math } }) => {
    equal(math.sumBinary([0.1, 0.2, 0.3]), 0.6, "sumBinary");
    // Negatives that cancel. Math.sumPrecise gets these wrong on Bun (by one
    // ulp and more), so this fails if the sum ever relies on it
    equal(math.sumBinary([-0.1, 0.3, -0.2]), -(2 ** -55), "sumBinary with negatives");
    equal(math.sumBinary([-1.5]), -1.5, "sumBinary of one negative");
    equal(math.sumBinary([1e308, 1e308, -1e308]), 1e308, "sumBinary past the largest number");
    throws(() => math.sumBinary([1, Number.NaN]), "RangeError", "values[1] must be a finite number");
  },
  "math.meanBinary and math.medianBinary": ({ root: { math } }) => {
    equal(math.meanBinary([0.1, 0.2, 0.3]), 0.2, "meanBinary");
    // These go through the BigInt and DataView.getBigUint64 path of the mean
    const max = Number.MAX_VALUE;
    equal(math.meanBinary([max, max, max, max, max]), max, "meanBinary of 5 times the largest number");
    equal(math.meanBinary([5e-324, 5e-324, 0]), 5e-324, "meanBinary of the smallest numbers");
    const values = [10, 9, 1, 2];
    equal(math.medianBinary(values), 5.5, "medianBinary");
    equal(values.join(), "10,9,1,2", "medianBinary leaves the array alone");
    equal(math.medianBinary([max, max]), max, "medianBinary of the largest numbers");
    throws(() => math.meanBinary([]), "RangeError", "values must be a non-empty array");
    throws(() => math.medianBinary([]), "RangeError", "values must be a non-empty array");
  },
  // The decimal forms read String(x) of the runtime and add in BigInt
  "math.sumDecimal and math.meanDecimal: the decimal values, rounded once": ({ root: { math } }) => {
    const max = Number.MAX_VALUE;
    equal(math.sumDecimal([0.1, 0.2]), 0.3, "sumDecimal");
    equal(math.sumDecimal([0.1, 0.2, -0.3]), 0, "sumDecimal of an exact zero, never -0");
    equal(math.sumDecimal([max, 1e292]), max, "sumDecimal below the limit (MAX_VALUE prints below its binary value)");
    equal(math.sumDecimal([2 ** 53, 0.1, 0.9]), 2 ** 53, "sumDecimal of a decimal tie");
    equal(math.sumDecimal([2 ** 53, 1, 1e-22]), 2 ** 53 + 2, "sumDecimal just past a tie, beyond 20 digits");
    equal(math.sumDecimal([1e308, 5e-324]), 1e308, "sumDecimal at both ends of the scale");
    equal(math.sumDecimal([1e308, -1e308, 5e-324]), 5e-324, "sumDecimal at both ends of the scale, the top cancelled");
    equal(math.sumDecimal([1, 2, 3]), 6, "sumDecimal of integers");
    equal(math.sumDecimal([0.1, -0.1, 0.1]), 0.1, "sumDecimal of a decimal place used again after it cancelled");
    equal(
      math.sumDecimal([Number.MAX_SAFE_INTEGER, 1, -1]),
      Number.MAX_SAFE_INTEGER,
      "sumDecimal past MAX_SAFE_INTEGER and back"
    );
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
    throws(() => math.randomFloat({ min: 2 }), "RangeError", "min must be less than or equal to max (max defaults to 1)");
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
    throws(
      () => delay.fixedDelay({ ms: 20, breakAt: 0 }),
      "RangeError",
      "breakAt must be a positive number if defined (at most 2147483647)"
    );
  },
  "delay.fixedRepeater": async ({ root: { delay } }) => {
    const starts = [];
    const count = await delay.fixedRepeater({ callback: () => void starts.push(Date.now()), ms: 15, times: 3 }).promise;
    equal(count, 3, "calls");
    for (let i = 1; i < starts.length; i++) within(starts[i] - starts[i - 1], 15, `gap ${i}`);
    throws(
      () => delay.fixedRepeater({ callback: () => {}, ms: 15, times: 1.5 }),
      "RangeError",
      "times must be a positive integer (at most 9007199254740991)"
    );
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
  "async.debounce": async ({ root: { async } }) => {
    // A burst runs once, ms after its last call, with the this and the
    // arguments of that call. Calls that came ms apart are no burst, so the
    // attempt is made again. ms is far above the 10 ms between the calls: on a
    // machine with 4 busy threads per core, a timer of 10 ms takes 30 ms or
    // more most of the time
    await attempt("a burst", async () => {
      const runs = [];
      const field = { name: "field" };
      const search = async.debounce({
        callback(...args) {
          runs.push({ at: Date.now(), self: this, args });
        },
        ms: 100,
      });
      const first = Date.now();
      equal(search.call(field, "a"), undefined, "what a call returns");
      await later(10);
      const last = Date.now();
      search.call(field, "ab", 2);
      if (Date.now() - first >= 100) {
        search.cancel();
        return false;
      }
      ok(search.pending(), "pending() while a call waits");
      await later(200);
      equal(runs.length, 1, "runs of one burst");
      equal(runs[0].self, field, "this of the last call");
      equal(runs[0].args.join(), "ab,2", "arguments of the last call");
      within(runs[0].at - last, 100, "the run after the last call");
      ok(!search.pending(), "pending() after the run");
      return true;
    });
    // flush() runs the waiting call at once, and cancel() drops it; neither
    // leaves the long timer behind
    const flushed = [];
    const long = async.debounce({ callback: (value) => flushed.push(value), ms: LONG });
    long("flushed");
    long.flush();
    equal(flushed.join(), "flushed", "flush()");
    long("dropped");
    long.cancel();
    ok(!long.pending(), "pending() after cancel()");
    // maxWait: in a busy loop the timers can't fire, so the runs happen
    // inside the calls, every maxWait, and the timer runs the last call after
    // the loop, unless it ran at once. With maxWait equal to ms, each run comes
    // at least ms after the one before, also when the process stops for ms
    // between two calls (as far as the clock says, the calls stopped)
    const inLoop = [];
    const save = async.debounce({ callback: (call) => inLoop.push({ call, at: Date.now() }), ms: 10, maxWait: 10 });
    const last = busyLoop(save, inLoop, 5);
    equal(save.pending(), inLoop.at(-1).call !== last, "pending() after the loop");
    await later(60);
    equal(inLoop.at(-1).call, last, "the last call of the loop runs");
    ok(!save.pending(), "pending() after the last run");
    checkRuns(inLoop, 10, "maxWait in a busy loop");
    // An abort drops the waiting call and clears the timer
    const dropped = () => fail("a dropped call ran");
    const controller = new AbortController();
    const aborted = async.debounce({ callback: dropped, ms: LONG, signal: controller.signal });
    aborted(1);
    controller.abort();
    ok(!aborted.pending(), "pending() after an abort");
    // Waits for the abort itself: the timer of AbortSignal.timeout is not one
    // of setTimeout, so on a busy machine a later setTimeout can fire first
    const signal = AbortSignal.timeout(20);
    const timed = async.debounce({ callback: dropped, ms: LONG, signal });
    timed(1);
    await new Promise((resolve) => signal.addEventListener("abort", resolve));
    ok(!timed.pending(), "pending() after AbortSignal.timeout(20)");
    throws(
      () => async.debounce({ callback: () => {}, ms: 100, maxWait: 50 }),
      "RangeError",
      "maxWait must be greater than or equal to ms"
    );
  },
  "async.throttle: never twice within ms, and the last call runs": async ({ root: { async } }) => {
    // Calls 1 and 2 at 0 and 3 at 80, with ms 60: runs at 0 (call 1, at
    // once), about 60 (call 2, by the timer) and about 120 (call 3, by the
    // timer). Call 2 comes right after call 1, with no timer between them, so
    // it is in the first window unless the process stopped right there; then
    // the attempt is made again. The wait before call 3 ends well inside the
    // second window, as a timer of Windows can fire up to 16 ms late, and if it
    // ends after it, call 3 runs at once, which is right too. Each run opens a
    // window of ms, measured with Date.now(), so run i comes at least i × ms
    // after call 1: in Firefox, whose clock is less precise on purpose, up to
    // EARLY sooner. That is measured from a reading taken before call 1, not
    // from the reading of the callback, which comes late if the process stops
    // between the reading of throttle and the callback
    await attempt("calls 1 and 2 at 0, and 3 at 80", async () => {
      const runs = [];
      const progress = async.throttle({ callback: (value) => runs.push({ value, at: Date.now() }), ms: 60 });
      const start = Date.now();
      progress(1);
      equal(runs.length, 1, "the first call runs at once");
      progress(2);
      if (Date.now() - start >= 60) {
        progress.cancel();
        return false;
      }
      ok(progress.pending(), "pending() while a call waits");
      await later(80);
      progress(3);
      await later(200);
      equal(runs.map(({ value }) => value).join(), "1,2,3", "the calls that ran");
      for (let i = 1; i < runs.length; i++) {
        within(runs[i].at - start, 60 * i, `run ${i} after the first call`);
      }
      ok(!progress.pending(), "pending() at the end");
      return true;
    });
    // In a busy loop the timers can't fire: a call that finds its window
    // over runs at once, so the runs come every ms, and the timer runs the
    // last call after the loop, unless it ran at once
    const inLoop = [];
    const tick = async.throttle({ callback: (call) => inLoop.push({ call, at: Date.now() }), ms: 10 });
    const last = busyLoop(tick, inLoop, 5);
    equal(inLoop[0].call, 1, "the first call of the loop runs at once");
    equal(tick.pending(), inLoop.at(-1).call !== last, "pending() after the loop");
    await later(60);
    equal(inLoop.at(-1).call, last, "the last call of the loop runs");
    ok(!tick.pending(), "pending() after the last run");
    checkRuns(inLoop, 10, "a busy loop");
    // An abort drops the waiting call and clears the timer
    const controller = new AbortController();
    const aborted = async.throttle({ callback: () => fail("a dropped call ran"), ms: LONG, leading: false, signal: controller.signal });
    aborted(1);
    controller.abort();
    ok(!aborted.pending(), "pending() after an abort");
    throws(
      () => async.throttle({ callback: () => {}, ms: 100, leading: false, trailing: false }),
      "RangeError",
      "leading and trailing must not both be false"
    );
  },
  // is: the guards with the runtime's own objects. They answer true or
  // false for any value, a revoked proxy included
  "is: the guards": ({ root }) => {
    const { is } = root;
    equal(is.isDefined(undefined), false, "isDefined(undefined)");
    equal(is.isDefined(null), true, "isDefined(null)");
    equal(is.isNonNullable(null), false, "isNonNullable(null)");
    equal(is.isNonNullable(0), true, "isNonNullable(0)");
    equal(is.isArray([]), true, "isArray([])");
    equal(is.isArray(new Proxy([], {})), true, "isArray of a proxy of []");
    equal(is.isArray(new Uint8Array(1)), false, "isArray of a Uint8Array");
    equal(is.isArray({ length: 0 }), false, "isArray({ length: 0 })");
    equal(is.isPlainObject({ a: 1 }), true, "isPlainObject({ a: 1 })");
    equal(is.isPlainObject(Object.create(null)), true, "isPlainObject(Object.create(null))");
    equal(is.isPlainObject(new Proxy({}, {})), true, "isPlainObject of a proxy of {}");
    equal(is.isPlainObject(JSON.parse('{"__proto__":null}')), true, "isPlainObject of JSON.parse");
    equal(is.isPlainObject(structuredClone({ a: 1 })), true, "isPlainObject of structuredClone");
    equal(is.isPlainObject(new Date(0)), false, "isPlainObject(new Date())");
    equal(is.isPlainObject(new Map()), false, "isPlainObject(new Map())");
    equal(is.isPlainObject(new (class Point {})()), false, "isPlainObject of an instance of a class");
    equal(is.isPlainObject(Math), false, "isPlainObject(Math)");
    equal(is.isPlainObject({ [Symbol.toStringTag]: "Custom" }), false, "isPlainObject with Symbol.toStringTag");
    // A module namespace has Symbol.toStringTag "Module", and on Bun another
    // prototype than null. The root is one where the ESM build is imported
    // as it is; a bundle or require gives a plain object instead
    if (Object.prototype.toString.call(root) === "[object Module]") {
      equal(is.isPlainObject(root), false, "isPlainObject of a module namespace");
    }
    const { proxy, revoke } = Proxy.revocable([], {});
    revoke();
    equal(is.isArray(proxy), false, "isArray of a revoked proxy");
    equal(is.isPlainObject(proxy), false, "isPlainObject of a revoked proxy");
    const trap = () => {
      throw new Error("trap");
    };
    equal(is.isPlainObject(new Proxy({}, { getPrototypeOf: trap })), false, "isPlainObject when getPrototypeOf throws");
    equal(is.isPlainObject(new Proxy({}, { has: trap })), false, "isPlainObject when has throws");
    equal([1, undefined, null].filter(is.isDefined).length, 2, "filter(isDefined)");
  },

  "is.assert": ({ root: { is } }) => {
    equal(is.assert(1), undefined, "assert(1)");
    throws(() => is.assert(0), "AssertionError", "Assertion failed");
    throws(() => is.assert(null, "user must be signed in"), "AssertionError", "user must be signed in");
    let built = 0;
    const lazy = () => {
      built++;
      return "built when it fails";
    };
    is.assert(true, lazy);
    equal(built, 0, "calls of the message function when the assertion holds");
    throws(() => is.assert("", lazy), "AssertionError", "built when it fails");
    equal(built, 1, "calls of the message function when it fails");
    throws(() => is.assert(false, () => undefined), "AssertionError", "Assertion failed");
    const error = thrownBy(() => is.assert(false));
    equal(error?.constructor, Error, "the class of the error");
    equal(String(error), "AssertionError: Assertion failed", "String(error)");
    equal(Object.prototype.toString.call(error), "[object Error]", "the tag of the error");
    throws(() => is.assert(true, 404), "TypeError", "message must be a string or a function if defined");
  },

  // An iframe gives the objects of another realm, with an Object.prototype
  // and an Array of their own; document.all is an object that typeof calls
  // "undefined" and that == null and ! take for null and false
  "is: an iframe and document.all (in browsers only)": ({ root: { is } }) => {
    if (typeof document === "undefined") return;
    const frame = document.createElement("iframe");
    document.documentElement.appendChild(frame);
    try {
      const other = frame.contentWindow;
      ok(!(new other.Array() instanceof Array), "the iframe is another realm");
      equal(is.isPlainObject(new other.Object()), true, "isPlainObject of an object of the iframe");
      equal(is.isPlainObject(other.Object.create(null)), true, "isPlainObject of Object.create(null) of the iframe");
      equal(is.isPlainObject(other.JSON.parse('{"a":1}')), true, "isPlainObject of JSON.parse of the iframe");
      equal(is.isPlainObject(new other.Date(0)), false, "isPlainObject of a Date of the iframe");
      equal(is.isPlainObject(new other.Array()), false, "isPlainObject of an array of the iframe");
      equal(is.isArray(new other.Array()), true, "isArray of an array of the iframe");
      equal(is.isArray(other.JSON.parse("[1]")), true, "isArray of JSON.parse of the iframe");
    } finally {
      frame.remove();
    }
    const all = document.all;
    equal(typeof all, "undefined", "typeof document.all");
    equal(is.isDefined(all), true, "isDefined(document.all)");
    equal(is.isNonNullable(all), true, "isNonNullable(document.all)");
    equal(is.isArray(all), false, "isArray(document.all)");
    equal(is.isPlainObject(all), false, "isPlainObject(document.all)");
    throws(() => is.assert(all), "AssertionError", "Assertion failed");
  },

  "async.debounce and async.throttle: the error of a run": async ({ root: { async } }) => {
    // In a call or in flush(), the error goes to the caller; in the timer, it
    // comes out of the timer as it is, an uncaught exception
    const boom = new Error("boom");
    const failing = () => {
      throw boom;
    };
    equal(thrownBy(() => async.throttle({ callback: failing, ms: 5 })()), boom, "a run in the call");
    const flushed = async.debounce({ callback: failing, ms: LONG });
    flushed();
    equal(thrownBy(() => flushed.flush()), boom, "a run in flush()");
    const caught = [];
    const stop = catchUncaught((error) => caught.push(error));
    try {
      async.debounce({ callback: failing, ms: 5 })();
      const throttled = async.throttle({ callback: (value) => value === 2 && failing(), ms: 5 });
      throttled(1);
      throttled(2);
      await later(100);
    } finally {
      stop();
    }
    equal(caught.length, 2, "uncaught exceptions");
    ok(caught.every((error) => error === boom), "each one is the error the callback threw");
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
