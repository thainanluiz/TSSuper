// Show the average age of the users in a list
import { mean } from "@thainanluiz/tssuper/math";

const users = [
  { name: "Ana", age: 31 },
  { name: "Bruno", age: 25 },
  { name: "Carla", age: 42 },
  { name: "Davi", age: 28 },
];

// mean takes an array of numbers, so map each user to the field first
console.log(mean(users.map((user) => user.age))); // => 31.5
