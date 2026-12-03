import { math } from "../helpers/subject";
import { describeSum } from "../helpers/sumSuite";

// sum is deprecated and goes in 0.3.0. Until then it keeps every case, the
// same ones as sumBinary, which replaces it with the same behavior
describeSum("sum", () => math.sum);
