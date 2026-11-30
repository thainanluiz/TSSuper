/** Error message for a value that cannot be used as a props object. */
export const PROPS_MESSAGE = "props must be an object";

/**
 * Check whether a value can be used as the props object of a library
 * function: any object except null and arrays. Primitives (undefined
 * included) and functions are rejected. Objects without a prototype and class
 * instances are accepted, because the fields are read by destructuring.
 */
export function isProps(value: unknown): value is object {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
