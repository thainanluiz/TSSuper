import { math } from "../helpers/subject";
import { describeSum } from "../helpers/sumSuite";

// The exact sum of the binary values, rounded once: what sum did until 0.3.0
describeSum("sumBinary", () => math.sumBinary);
