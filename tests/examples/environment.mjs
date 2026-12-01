/**
 * Loaded with `--import` before an example runs (see run.mjs). It makes the
 * example's output the same on every run:
 *
 * - Timers and dates use a virtual clock. setTimeout, setInterval, their
 *   clear functions, Date and performance.now are replaced. The clock stands
 *   still while the example has work to do; when the process would otherwise
 *   go idle, it jumps to the next timer and runs it. An example that takes
 *   2 seconds runs in a few milliseconds, and every duration is exact.
 * - Math.random always returns the same value: 0 when EXAMPLE_RANDOM is
 *   "low", and 1 - 2^-32 when it is "high". That is not the largest number
 *   below 1 on purpose: with that one, min + Math.random() * (max - min)
 *   rounds to max in many intervals, such as [1, 2), and randomFloat would
 *   draw again until it gives up and returns min. 1 - 2^-32 still gives
 *   randomInt its maximum in every range of up to 2^32 values.
 * - crypto.getRandomValues fills every array with zeros, in both modes, so
 *   secureRandomInt always gives its min. No fixed value could give its max
 *   instead: an all-ones word is rejected whenever the number of values is
 *   not a power of 2, so it would draw until it gives up. An example
 *   therefore prints only facts about a secure value that do not depend on
 *   it, such as whether it is in range.
 * - console writes everything to stdout, errors and warnings included, so
 *   the runner reads every line in the order it was printed.
 * - Each write to stdout is also reported on file descriptor 3, which the
 *   runner opens, as a JSON line: the text and the line of the example that
 *   wrote it (the innermost frame of the example in the stack). That is the
 *   line where the console call starts, which a `// =>` comment documents.
 * - fetch never reaches the network: examples run offline and use a stand-in
 *   function instead. A call is reported on file descriptor 3, so the
 *   example fails even if it catches the rejection that fetch returns.
 *
 * Timers keep the Node.js rules: a delay below 1 ms (0, negative, NaN) or
 * above 2^31 - 1 ms becomes 1 ms, and timers left only unref()'d do not keep
 * the process running. AbortSignal.timeout uses the virtual clock too: like
 * the real one, it aborts with a TimeoutError, and its timer does not keep
 * the process running. node:timers/promises still uses real time.
 */
import { Console } from "node:console";
import { writeSync } from "node:fs";

const realSetImmediate = globalThis.setImmediate;
const RealDate = globalThis.Date;

// The virtual clock starts at a fixed date
const START = RealDate.UTC(2026, 0, 1);
const TIMEOUT_MAX = 2 ** 31 - 1;
// Stops an example whose timers never end, such as an uncleared setInterval
const MAX_TIMERS = 100_000;
const RANDOM = { low: 0, high: 1 - 2 ** -32 };

let now = START;
let lastId = 0;
let lastSeq = 0;
let fired = 0;
const timers = new Map();

class Timeout {
  constructor(callback, delay, args, repeat) {
    if (typeof callback !== "function") {
      throw new TypeError('The "callback" argument must be of type function');
    }
    // Like Node.js: out-of-range delays become 1 ms; fractions round up
    // because a timer never runs early
    const ms = Number(delay);
    this.delay = ms >= 1 && ms <= TIMEOUT_MAX ? Math.ceil(ms) : 1;
    this.callback = callback;
    this.args = args;
    this.repeat = repeat;
    this.refed = true;
    this.id = ++lastId;
    this.schedule();
    timers.set(this.id, this);
  }

  // Timers due at the same time run in the order they were scheduled
  schedule() {
    this.time = now + this.delay;
    this.seq = ++lastSeq;
  }

  ref() {
    this.refed = true;
    return this;
  }

  unref() {
    this.refed = false;
    return this;
  }

  hasRef() {
    return this.refed;
  }

  refresh() {
    if (timers.has(this.id)) this.schedule();
    return this;
  }

  [Symbol.toPrimitive]() {
    return this.id;
  }
}

function clear(handle) {
  timers.delete(handle instanceof Timeout ? handle.id : Number(handle));
}

globalThis.setTimeout = (callback, delay, ...args) => new Timeout(callback, delay, args, false);
globalThis.setInterval = (callback, delay, ...args) => new Timeout(callback, delay, args, true);
globalThis.clearTimeout = clear;
globalThis.clearInterval = clear;

AbortSignal.timeout = function timeout(delay) {
  const controller = new AbortController();
  const reason = () => new DOMException("The operation was aborted due to timeout", "TimeoutError");
  new Timeout(() => controller.abort(reason()), delay, [], false).unref();
  return controller.signal;
};

// Date() and new Date() read the virtual clock; new Date(value) is unchanged
function VirtualDate(...args) {
  if (new.target === undefined) return new RealDate(now).toString();
  return args.length === 0 ? new RealDate(now) : new RealDate(...args);
}
VirtualDate.prototype = RealDate.prototype;
VirtualDate.now = () => now;
VirtualDate.parse = RealDate.parse;
VirtualDate.UTC = RealDate.UTC;
globalThis.Date = VirtualDate;

Object.defineProperty(performance, "now", {
  value: () => now - START,
  configurable: true,
  writable: true,
});

// Runs the next timer, the earliest one, after advancing the clock to it
function fireNext() {
  let next;
  for (const timer of timers.values()) {
    if (!next || timer.time < next.time || (timer.time === next.time && timer.seq < next.seq)) {
      next = timer;
    }
  }
  if (!next) return;
  if (++fired > MAX_TIMERS) {
    throw new Error(`The example was stopped after ${MAX_TIMERS} timers: are its timers ever cleared?`);
  }
  now = next.time;
  if (next.repeat) next.schedule();
  else timers.delete(next.id);
  next.callback(...next.args);
}

// Emitted whenever the event loop runs out of work. While a referenced timer
// is pending, one real setImmediate keeps the process alive to run it, and
// the microtasks it queues run before the loop goes idle again.
process.on("beforeExit", () => {
  for (const timer of timers.values()) {
    if (timer.refed) {
      realSetImmediate(fireNext);
      return;
    }
  }
});

const mode = process.env.EXAMPLE_RANDOM;
if (!Object.hasOwn(RANDOM, mode)) {
  throw new Error(`EXAMPLE_RANDOM must be "low" or "high", got ${JSON.stringify(mode)}`);
}
Math.random = () => RANDOM[mode];

// An own property of the crypto object shadows the method of its prototype
Object.defineProperty(globalThis.crypto, "getRandomValues", {
  value: function getRandomValues(array) {
    if (!ArrayBuffer.isView(array)) {
      throw new TypeError('The "array" argument must be a typed array');
    }
    new Uint8Array(array.buffer, array.byteOffset, array.byteLength).fill(0);
    return array;
  },
  configurable: true,
  writable: true,
});

// The example comes on standard input, so its frames in a stack trace are
// at "[eval]" (or "[eval1]"), with the line and the column. Type stripping
// keeps the lines of the TypeScript source
const EXAMPLE_FRAME = /\[eval\d*\]:(\d+):\d+/;

// A report for the runner, on file descriptor 3. Without it (the environment
// loaded by hand), nothing is reported
function report(data) {
  try {
    writeSync(3, `${JSON.stringify(data)}\n`);
  } catch {
    // No file descriptor 3
  }
}

// The line of the example that is running, or null outside its code
function exampleLine() {
  const limit = Error.stackTraceLimit;
  Error.stackTraceLimit = Infinity;
  const stack = new Error().stack ?? "";
  Error.stackTraceLimit = limit;
  const match = EXAMPLE_FRAME.exec(stack);
  return match ? Number(match[1]) : null;
}

const writeStdout = process.stdout.write.bind(process.stdout);
process.stdout.write = (chunk, ...rest) => {
  const text = typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8");
  report({ line: exampleLine(), text });
  return writeStdout(chunk, ...rest);
};

globalThis.fetch = async function fetch() {
  report({ fetch: exampleLine() });
  throw new TypeError("examples run offline: use a stand-in function instead of fetch");
};

globalThis.console = new Console({
  stdout: process.stdout,
  stderr: process.stdout,
  colorMode: false,
});
