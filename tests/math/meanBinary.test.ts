import { describeMean } from "../helpers/meanSuite";
import { math } from "../helpers/subject";

// The exact mean of the binary values, rounded once: what mean did until 0.3.0
describeMean("meanBinary", () => math.meanBinary);
