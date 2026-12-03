import { describeMean } from "../helpers/meanSuite";
import { math } from "../helpers/subject";

// mean is deprecated and goes in 0.3.0. Until then it keeps every case, the
// same ones as meanBinary, which replaces it with the same behavior
describeMean("mean", () => math.mean);
