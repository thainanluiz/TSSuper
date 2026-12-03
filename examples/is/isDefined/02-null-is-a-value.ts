// List the sale prices that have loaded, where null means "not on sale"
import { isDefined } from "@thainanluiz/tssuper/is";

// A stand-in for prices that load one by one: undefined until a price arrives,
// then the sale price, or null when the product isn't on sale
const salePrices: (number | null | undefined)[] = [19.9, null, undefined, 7.5];

// isDefined drops only undefined, so the null of a product that isn't on sale
// stays. isNonNullable would drop it too, and that product would disappear
for (const price of salePrices.filter(isDefined)) {
  console.log(price === null ? "Not on sale" : `On sale for $${price.toFixed(2)}`);
}

// Example output:
// On sale for $19.90
// Not on sale
// On sale for $7.50
