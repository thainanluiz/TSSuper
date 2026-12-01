// Average three measurements from a sensor, without a rounding error
import { mean } from "@thainanluiz/tssuper/math";

const readings = [0.1, 0.2, 0.3];

// Adding one by one and dividing rounds at every step
console.log(readings.reduce((a, b) => a + b) / readings.length); // => 0.20000000000000004

// mean is the exact mean, rounded once
console.log(mean(readings)); // => 0.2
