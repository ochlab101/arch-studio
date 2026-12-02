import { test } from "node:test";
import assert from "node:assert/strict";
import { localApi } from "../src/local-api.js";
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
};
test("browser workspace persists papers, revisions and components", async () => {
  const list = await localApi("/api/papers");
  assert.equal(list.length, 1);
  assert.equal((await localApi("/api/papers/" + list[0].id)).id, list[0].id);
  const p = await localApi("/api/papers", {
    method: "POST",
    body: JSON.stringify({ name: "Test", nodes: [], edges: [] }),
  });
  const next = await localApi("/api/papers/" + p.id, {
    method: "PUT",
    body: JSON.stringify({
      name: "Test 2",
      nodes: [],
      edges: [],
      expectedRevision: 1,
    }),
  });
  assert.equal(next.revision, 2);
  await assert.rejects(
    localApi("/api/papers/" + p.id, {
      method: "PUT",
      body: JSON.stringify({
        name: "stale",
        nodes: [],
        edges: [],
        expectedRevision: 1,
      }),
    }),
    (e) => e.status === 409,
  );
  assert.equal(
    (await localApi("/api/papers/" + p.id + "/revisions")).length,
    2,
  );
  const restored = await localApi("/api/papers/" + p.id + "/restore/1", {
    method: "POST",
    body: JSON.stringify({ expectedRevision: 2 }),
  });
  assert.equal(restored.name, "Test");
  assert.equal(restored.revision, 3);
  const c = await localApi("/api/components", {
    method: "POST",
    body: JSON.stringify({
      name: "Firewall",
      icon: "x",
      description: "",
      category: "Custom",
      color: "red",
    }),
  });
  assert((await localApi("/api/components")).some((x) => x.id === c.id));
  await localApi("/api/components/" + c.id, { method: "DELETE" });
  assert(!(await localApi("/api/components")).some((x) => x.id === c.id));
});
