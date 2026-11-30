# Current Functions Available

Every function takes a single object argument and validates it when called. Invalid input throws a `TypeError` when a value has the wrong type (for example a string instead of a number, `null`, or a missing required property) and a `RangeError` when the type is right but the value is not allowed. A message that describes both requirements, such as `ms must be a positive number (at most 2147483647)`, is used with both classes. `fixedDelay` and `fixedRepeater` throw on the call; their promise never rejects because of invalid input.

## 0.0.12

- [fixedRepeater](https://github.com/thainanluiz/TSSuper/blob/main/examples/delay/fixedRepeater.ts) ({ callback: Function, ms: number, times: number })

  Calls a function a fixed number of times at a fixed interval, without overlapping calls.

  ### Parameters

  - `callback`: Function to be repeated. It can be async: if it returns a promise (or another thenable), the repeater waits for it to settle before the next call, so calls never overlap. If that promise never settles, the repeater waits forever; call `cancel` to stop it.
  - `ms`: Time in milliseconds from the start of one call to the start of the next; the first call happens `ms` after `fixedRepeater` is called (positive, at most `2147483647`). If the previous call's promise has not settled by then, the next call starts as soon as it settles.
  - `times`: Number of times to call the function (positive integer, at most `9007199254740991`).

  ### Returns

  Returns an object `{ promise, cancel }`:

  - `promise`: resolves with the number of calls made once all repetitions are done, including the promise of the last call (or when `cancel` is called). If the callback throws or its promise rejects, the repetitions stop and the promise rejects with that error.
  - `cancel`: stops the repetitions and resolves the promise immediately with the number of calls made so far, counting a call still in progress. Nothing that call does afterwards changes the result: a promise it returned is not awaited and is ignored even if it rejects, and an error it throws after calling `cancel` is ignored.

  ### Errors

  - `props must be an object` (`TypeError`): the argument is not an object, or is an array or a function.
  - `callback must be a function` (`TypeError`).
  - `ms must be a positive number (at most 2147483647)` (`TypeError` if `ms` is not a number, `RangeError` otherwise).
  - `times must be a positive integer (at most 9007199254740991)` (`TypeError` if `times` is not a number, `RangeError` otherwise).

  <br>

## 0.0.10

- [fixedDelay](https://github.com/thainanluiz/TSSuper/blob/main/examples/delay/fixedDelay.ts) ({ ms: number, breakAt?: number, returnElapsed?: boolean })

  Creates a cancellable delay of a fixed amount of time.

  ### Parameters

  - `ms`: Time in milliseconds to wait (positive, at most `2147483647`).
  - `breakAt` (optional): Time in milliseconds after which the delay resolves early.
  - `returnElapsed` (optional): If `true`, the promise resolves with the elapsed time.

  ### Returns

  Returns an object `{ promise, cancel }`:

  - `promise`: resolves when the delay ends (after `ms`, after `breakAt`, or when `cancel` is called) — with the elapsed time in milliseconds if `returnElapsed` is `true`, otherwise with `undefined`.
  - `cancel`: ends the delay and resolves the promise immediately.

  ### Errors

  - `props must be an object` (`TypeError`): the argument is not an object, or is an array or a function.
  - `ms must be a positive number (at most 2147483647)` (`TypeError` if `ms` is not a number, `RangeError` otherwise).
  - `breakAt must be a positive number if defined (at most 2147483647)` (`TypeError` if `breakAt` is not a number, `RangeError` otherwise).
  - `returnElapsed must be a boolean if defined` (`TypeError`).

  <br>

## 0.0.6

- [formatNumber](https://github.com/thainanluiz/TSSuper/blob/main/examples/math/formatNumber.ts) ({ number: number, decimalPlaces: number })

  Rounds a number to a specified number of decimal places (halves are rounded away from zero, so `1.005` becomes `1.01`).

  ### Parameters

  - `number`: The number to be formatted (must be finite).
  - `decimalPlaces`: Number of decimal places to round to (integer from `0` to `100`).

  ### Returns

  Returns the formatted number.

  ### Errors

  - `props must be an object` (`TypeError`): the argument is not an object, or is an array or a function.
  - `number must be a number` (`TypeError`).
  - `number must be a finite number` (`RangeError`).
  - `decimalPlaces must be an integer` (`TypeError` if `decimalPlaces` is not a number, `RangeError` otherwise).
  - `decimalPlaces must be non-negative` (`RangeError`).
  - `decimalPlaces must be at most 100` (`RangeError`).

  <br>

## 0.0.1

- [randomInt](https://github.com/thainanluiz/TSSuper/blob/main/examples/math/randomInt.ts) ({ min?: number, max?: number })

  Generates a random integer between the specified minimum and maximum values. It uses `Math.random()`, so it is not suitable for security-sensitive values such as passwords, tokens or keys; use `crypto.getRandomValues()` for those.

  ### Parameters

  - `min`: Minimum value (inclusive), a safe integer (from `-9007199254740991` to `9007199254740991`).
  - `max`: Maximum value (inclusive), a safe integer not less than `min`. `max - min` must be at most `9007199254740991`.

  ### Returns

  Returns a random integer between `min` and `max`.

  ### Default Range

  Default values for `min` and `max` are `{ min: 0, max: 10 }`, so `randomInt()` returns an integer from 0 to 10.

  ### Errors

  - `props must be an object if defined` (`TypeError`): the argument is given but is not an object, or is an array or a function.
  - `min must be a safe integer (between -9007199254740991 and 9007199254740991)` (`TypeError` if `min` is not a number, `RangeError` otherwise), and the same for `max`.
  - `min must be less than or equal to max` (`RangeError`). If `max` was omitted, the message ends with ` (max defaults to 10)`; if `min` was omitted, with ` (min defaults to 0)`.
  - `max - min must be at most 9007199254740991` (`RangeError`). If `max` was omitted, the message ends with ` (max defaults to 10)`.

  <br>
