// Check an email field each time the user pauses while typing it
import { debounce } from "@thainanluiz/tssuper/async";

const start = Date.now();

const check = debounce({
  callback: (email: string) => {
    const verdict = email.includes(".") ? "valid" : "incomplete";
    console.log(`${Date.now() - start} ms: "${email}" is ${verdict}`);
  },
  ms: 300,
});

// A stand-in for the input event: two bursts of typing, with a pause of
// almost a second between them
check("ana");
const keys: [number, string][] = [
  [100, "ana@"],
  [200, "ana@mail"],
  [1000, "ana@mail."],
  [1100, "ana@mail.com"],
];
for (const [time, email] of keys) setTimeout(() => check(email), time);

// One check per pause, 300 ms after its last key, with the text of that key
//
// Example output:
// ~500 ms: "ana@mail" is incomplete
// ~1400 ms: "ana@mail.com" is valid
