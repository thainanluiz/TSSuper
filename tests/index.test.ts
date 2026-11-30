import { describe, expect, test } from "vitest";
import { tssuper } from "./helpers/subject";

describe("package entry point", () => {
  test("should expose the math and delay namespaces", () => {
    expect(Object.keys(tssuper).sort()).toEqual(["delay", "math"]);
  });

  test("should expose every public function", () => {
    expect(Object.keys(tssuper.math).sort()).toEqual([
      "clamp",
      "formatNumber",
      "mean",
      "median",
      "randomFloat",
      "randomInt",
      "round",
      "secureRandomInt",
      "sum",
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
    expect(typeof tssuper.math.sum).toBe("function");
    expect(typeof tssuper.math.mean).toBe("function");
    expect(typeof tssuper.math.median).toBe("function");
    expect(typeof tssuper.math.formatNumber).toBe("function");
    expect(typeof tssuper.delay.fixedDelay).toBe("function");
    expect(typeof tssuper.delay.fixedRepeater).toBe("function");
    expect(typeof tssuper.delay.sleep).toBe("function");
  });
});
