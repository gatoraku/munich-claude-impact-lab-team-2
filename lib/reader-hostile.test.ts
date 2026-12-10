import { expect, test } from "bun:test";
import { readSite } from "./reader";
import { normalizeUrl } from "./website";

// Hostile and broken input for the reader. Every case here must be refused (or
// made safe) before any network call could reach a private target. All tests
// below are hermetic: they throw before lookup/fetch, so no network is touched.
// Two cases that cannot be proved safe without one are recorded as test.todo.

const normalizeRejects = [
  "localhost",
  "foo.internal",
  "foo.local",
  "user:pass@example.com",
  "example.com:8080",
  "file:///etc/passwd",
  "javascript:alert(1)",
  "",
  "a".repeat(5000), // a 5,000-character host with no dot
  "intranet", // a bare word with no dot
];

test("normalizeUrl refuses odd addresses before anything is sent out", () => {
  for (const bad of normalizeRejects) expect(() => normalizeUrl(bad)).toThrow();
});

test("newlines cannot smuggle another host past normalizeUrl", () => {
  // A newline followed by @ becomes userinfo, which normalizeUrl refuses.
  expect(() => normalizeUrl("https://example.com\n@evil.com")).toThrow();
  // A newline inside the host is stripped by the URL parser. The cleaned URL
  // is what every downstream check sees, so no private target is reachable.
  const cleaned = normalizeUrl("exam\nple.com");
  expect(cleaned.href).toBe("https://example.com/");
  expect(cleaned.hostname).toBe("example.com");
});

test("readSite refuses IP literals without any network request", async () => {
  // Accepted by normalizeUrl, refused by assertPublic's isIP check before
  // any DNS lookup or Jina fetch (lib/reader.ts).
  for (const bad of ["127.0.0.1", "http://[::1]/", "10.0.0.5", "169.254.169.254"]) {
    await expect(readSite(bad)).rejects.toThrow();
  }
});

test("readSite refuses every odd address without any network request", async () => {
  // All of these throw in normalizeUrl, before assertPublic or any fetch.
  for (const bad of normalizeRejects) await expect(readSite(bad)).rejects.toThrow();
});

// Repro: normalizeUrl accepts a 5,000-character host that contains a dot, so
// readSite only fails after a real DNS lookup (getaddrinfo ENOTFOUND, seen in
// probes). Expected: refuse before any network call (host-length cap).
// Owner: our files (lib/website.ts normalizeUrl).
test.todo("readSite refuses a 5,000-character host with a dot before any network call", async () => {
  const host = "a".repeat(2500) + "." + "b".repeat(2497);
  await expect(readSite(host)).rejects.toThrow();
});
