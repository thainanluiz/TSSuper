// Show the average height, in meters, that the users typed in their profiles
import { meanDecimal } from "@thainanluiz/tssuper/math";

const users = [
  { name: "Ana", height: 1.62 },
  { name: "Bruno", height: 1.8 },
  { name: "Carla", height: 1.75 },
  { name: "Davi", height: 1.69 },
];

// meanDecimal takes an array of numbers, so map each user to the field first
console.log(meanDecimal(users.map((user) => user.height))); // => 1.715
