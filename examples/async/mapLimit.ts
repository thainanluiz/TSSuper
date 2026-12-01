// Fetch the titles of several pages, at most 2 requests at a time
import { mapLimit } from "@thainanluiz/tssuper/async";

// A stand-in for a request. In real code, this would call fetch(url)
async function fetchTitle(url: string) {
  return `Title of ${url}`;
}

const urls = ["/home", "/about", "/blog"];
const titles = await mapLimit({ items: urls, concurrency: 2, callback: fetchTitle });

// The titles come in the same order as the urls
console.log(titles); // => ["Title of /home", "Title of /about", "Title of /blog"]
