// A documented line that never prints
// Fails: line 4: documented "debug", but nothing printed there
const verbose = Number("0") > 1;
if (verbose) console.log("debug"); // => debug
