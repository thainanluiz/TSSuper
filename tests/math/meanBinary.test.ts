import { describeMean } from "../helpers/meanSuite";
import { math } from "../helpers/subject";

// The exact mean of the binary values, rounded once: what mean does today
describeMean("meanBinary", () => math.meanBinary);
