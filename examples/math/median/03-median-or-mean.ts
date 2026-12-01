// Choose between the median and the mean to describe the salaries of a small
// team, where one salary is much higher than the others
import { mean, median } from "@thainanluiz/tssuper/math";

const salaries = [3000, 3200, 3500, 3800, 25_000];

// The one high salary pulls the mean far above what most people earn
console.log(mean(salaries)); // => 7700

// The median stays with the typical salary
console.log(median(salaries)); // => 3500
