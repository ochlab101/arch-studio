import assert from "node:assert/strict";
import test from "node:test";
import { createId } from "../src/id.js";

test("uses the browser UUID on secure origins", () => {
  assert.equal(createId({ randomUUID: () => "native" }), "native");
});

test("creates a v4 UUID with getRandomValues alone on HTTP", () => {
  const id = createId({ getRandomValues: (bytes) => bytes.fill(255) });
  assert.equal(id, "ffffffff-ffff-4fff-bfff-ffffffffffff");
});
