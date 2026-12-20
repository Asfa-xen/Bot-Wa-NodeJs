import test from "node:test";
import assert from "node:assert/strict";
import { validateMediaUrl } from "../src/media-url.js";

test("accepts HTTPS URLs from supported platforms", () => {
  assert.equal(validateMediaUrl("https://youtu.be/example"), "https://youtu.be/example");
  assert.equal(validateMediaUrl("https://www.instagram.com/reel/example/"), "https://www.instagram.com/reel/example/");
});

test("rejects unsupported hosts and non-HTTPS URLs", () => {
  assert.throws(() => validateMediaUrl("https://youtube.com.attacker.example/video"), /Gunakan/);
  assert.throws(() => validateMediaUrl("http://tiktok.com/video"), /Gunakan/);
});
