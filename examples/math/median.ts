// The examples of math.median are in examples/math/median/. median is deprecated
// since 0.2.3: with an even number of values, it takes the midpoint of their
// binary values, which surprises with decimal values typed by people. Version
// 0.3.0 replaces it.
//
// - 01-basic.ts: the typical response time of a server
// - 02-odd-and-even-lengths.ts: the middle value, or the midpoint of two
// - 03-median-or-mean.ts: one high salary moves the mean, not the median
// - 04-the-list-stays-as-it-is.ts: median sorts a copy, by value
// - 05-midpoint-of-decimal-values.ts: why [0.1, 0.2] gives 0.15000000000000002
