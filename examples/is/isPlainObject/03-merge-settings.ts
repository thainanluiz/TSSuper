// Merge the settings a user saved over the defaults, including the nested ones
import { isPlainObject } from "@thainanluiz/tssuper/is";

function merge(defaults: Record<string, unknown>, saved: Record<string, unknown>) {
  const result: Record<string, unknown> = { ...defaults };
  for (const [key, value] of Object.entries(saved)) {
    const current = result[key];
    // Go into plain objects only. A date or a list replaces the default as a
    // whole: merged key by key, a date would lose its value and become {}
    result[key] = isPlainObject(current) && isPlainObject(value) ? merge(current, value) : value;
  }
  return result;
}

const defaults = {
  theme: { color: "blue", fontSize: 14 },
  backupSince: new Date("2026-01-01T00:00:00Z"),
};

// A stand-in for the settings the user changed
const saved = {
  theme: { fontSize: 16 },
  backupSince: new Date("2026-03-01T00:00:00Z"),
};

const settings = merge(defaults, saved);

console.log(JSON.stringify(settings.theme)); // => {"color":"blue","fontSize":16}
console.log(JSON.stringify(settings.backupSince)); // => "2026-03-01T00:00:00.000Z"
