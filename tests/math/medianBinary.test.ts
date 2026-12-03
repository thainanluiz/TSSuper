import { describeMedian } from "../helpers/medianSuite";
import { math } from "../helpers/subject";

// The middle value, or the exact midpoint of the two middle binary values
// rounded once: what median does today
describeMedian("medianBinary", () => math.medianBinary);
