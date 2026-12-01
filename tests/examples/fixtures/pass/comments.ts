// A "//" inside a string, as in a URL, does not hide the comment after it,
// and a comment that only mentions // => is not one
const url = new URL("https://example.com/files/a.txt");
console.log(url.pathname); // => /files/a.txt
console.log("https://example.com"); // => https://example.com

// A call over several lines: the comment goes on the line where it starts
console.log( // => a b
  "a",
  "b"
);
