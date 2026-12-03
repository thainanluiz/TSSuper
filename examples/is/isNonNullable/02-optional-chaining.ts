// Print the cities of the shipping labels, when an order may have no customer or no city
import { isNonNullable } from "@thainanluiz/tssuper/is";

type Order = { id: number; customer: { city: string | null } | null };

// A stand-in for orders from an API, which sends null for a missing customer
// and for a missing city
const orders: Order[] = [
  { id: 1, customer: { city: "Lisbon" } },
  { id: 2, customer: null },
  { id: 3, customer: { city: null } },
  { id: 4, customer: { city: "Porto" } },
];

// order.customer?.city gives undefined when there is no customer, and null
// when there is no city: isNonNullable drops both
const cities = orders.map((order) => order.customer?.city).filter(isNonNullable);

for (const city of cities) {
  console.log(city.toUpperCase());
}

// Example output:
// LISBON
// PORTO
