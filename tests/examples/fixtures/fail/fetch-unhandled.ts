// A fetch nobody handles: blocked, and the example exits with the error
// Fails: line 4 calls fetch: examples run offline
// Fails: exited with code 1 (Math.random always 0)
const response = await fetch("https://example.com");
console.log(response.status); // => 200
