// console.log passed to a timer prints with no line of the example in the
// stack, so no comment can document it
// Fails: printed "late" outside the code of the example
setTimeout(console.log, 10, "late");
