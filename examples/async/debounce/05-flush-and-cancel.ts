// Save a draft a second after the last change, save it at once when the user
// leaves the page, and drop it when they discard it
import { debounce } from "@thainanluiz/tssuper/async";

const save = debounce({
  callback: (text: string) => console.log(`Saved "${text}"`), // => Saved "Hello"
  ms: 1000,
});

save("Hello");

// pending() tells whether a call is waiting to run
console.log(save.pending() ? "Unsaved changes" : "All saved"); // => Unsaved changes

// The user leaves the page: flush() runs the waiting call now
save.flush();
console.log(save.pending() ? "Unsaved changes" : "All saved"); // => All saved

// The user types more, then clicks "Discard": cancel() drops the waiting call,
// so "Hello, wor" is never saved
save("Hello, wor");
save.cancel();
console.log(save.pending() ? "Unsaved changes" : "All saved"); // => All saved
