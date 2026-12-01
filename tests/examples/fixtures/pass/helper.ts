// A helper that prints: the comment goes on the console.log inside it, the
// line where the call starts, not on the line that calls the helper
function announce(name: string) {
  console.log(`${name} is ready`); // => app is ready
}

announce("app");
