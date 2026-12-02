// Show the average rating of a product. mean is deprecated since 0.2.3: it
// averages the binary values of the numbers, which surprises with decimal
// values typed by people (see 02-values-typed-in-decimal.ts). Version 0.3.0
// replaces it with meanDecimal and meanBinary.
import { mean } from "@thainanluiz/tssuper/math";

const ratings = [4, 5, 3, 5, 4];
console.log(`Rated ${mean(ratings)} out of 5`); // => Rated 4.2 out of 5
