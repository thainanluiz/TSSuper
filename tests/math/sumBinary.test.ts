import { math } from "../helpers/subject";
import { describeSum } from "../helpers/sumSuite";

// The exact sum of the binary values, rounded once: what sum does today
describeSum("sumBinary", () => math.sumBinary);
