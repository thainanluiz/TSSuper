import { describe, expect, test } from "vitest";
import { tssuper } from "./helpers/subject";

describe("package entry point", () => {
  test("should expose the async, delay and math namespaces", () => {
    expect(Object.keys(tssuper).sort()).toEqual(["async", "delay", "math"]);
  });

  test("should expose every public function", () => {
    expect(Object.keys(tssuper.async).sort()).toEqual(["debounce", "mapLimit", "retry", "throttle", "timeout"]);
    expect(typeof tssuper.async.debounce).toBe("function");
    expect(typeof tssuper.async.throttle).toBe("function");
    expect(typeof tssuper.async.mapLimit).toBe("function");
    expect(typeof tssuper.async.retry).toBe("function");
    expect(typeof tssuper.async.timeout).toBe("function");
    expect(Object.keys(tssuper.math).sort()).toEqual([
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
    ]);
    expect(Object.keys(tssuper.delay).sort()).toEqual([
      "fixedDelay",
      "fixedRepeater",
      "sleep",
    ]);
    expect(typeof tssuper.math.clamp).toBe("function");
    expect(typeof tssuper.math.randomFloat).toBe("function");
    expect(typeof tssuper.math.randomInt).toBe("function");
    expect(typeof tssuper.math.round).toBe("function");
    expect(typeof tssuper.math.secureRandomInt).toBe("function");
    expect(typeof tssuper.math.sumBinary).toBe("function");
    expect(typeof tssuper.math.meanBinary).toBe("function");
    expect(typeof tssuper.math.medianBinary).toBe("function");
    expect(typeof tssuper.math.sumDecimal).toBe("function");
    expect(typeof tssuper.math.meanDecimal).toBe("function");
    expect(typeof tssuper.math.medianDecimal).toBe("function");
    expect(typeof tssuper.math.formatNumber).toBe("function");
    expect(typeof tssuper.delay.fixedDelay).toBe("function");
    expect(typeof tssuper.delay.fixedRepeater).toBe("function");
    expect(typeof tssuper.delay.sleep).toBe("function");
  });
});
