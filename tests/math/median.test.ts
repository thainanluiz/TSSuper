import { describeMedian } from "../helpers/medianSuite";
import { math } from "../helpers/subject";

// median is deprecated and goes in 0.3.0. Until then it keeps every case, the
// same ones as medianBinary, which replaces it with the same behavior
describeMedian("median", () => math.median);
