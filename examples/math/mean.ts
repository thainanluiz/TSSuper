// The examples of math.mean are in examples/math/mean/. mean is deprecated since
// 0.2.3: it averages the binary values of the numbers, which surprises with
// decimal values typed by people. Version 0.3.0 replaces it with meanDecimal and
// meanBinary.
//
// - 01-basic.ts: the average rating of a product
// - 02-values-typed-in-decimal.ts: why [0.1, 0.2] gives 0.15000000000000002
// - 03-average-of-a-field.ts: the average age of a list of users
// - 04-no-values-yet.ts: an empty array throws, instead of giving NaN
