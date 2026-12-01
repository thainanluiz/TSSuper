// fetch is blocked, even when the example handles its rejection
// Fails: line 4 calls fetch: examples run offline, so use a stand-in function instead
try {
  await fetch("https://example.com");
} catch {
  console.log("offline"); // => offline
}
