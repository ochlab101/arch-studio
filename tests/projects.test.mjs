import { test } from "node:test";
import assert from "node:assert/strict";
import { localApi } from "../src/local-api.js";
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
};
test("legacy migration preserves pages and revisions; project transfer is atomic", async () => {
  const old = {
    papers: [
      {
        id: "old",
        name: "Old",
        nodes: [],
        edges: [],
        revision: 2,
        createdAt: "2026",
        updatedAt: "2026",
      },
    ],
    components: [],
    revisions: {
      old: [
        {
          revision: 2,
          createdAt: "2026",
          document: {
            id: "old",
            name: "Old",
            nodes: [],
            edges: [],
            revision: 2,
          },
        },
      ],
    },
  };
  store.set("standalone-studio-shared-v1", JSON.stringify(old));
  const projects = await localApi("/api/projects");
  const list = await localApi("/api/papers");
  assert.equal(list[0].projectId, projects[0].id);
  assert.equal((await localApi("/api/papers/old/revisions"))[0].revision, 2);
  const before = store.get("standalone-studio-shared-v1");
  await assert.rejects(
    localApi("/api/projects/import", {
      method: "POST",
      body: JSON.stringify({
        name: "broken",
        pages: [{ name: "bad", nodes: null, edges: [] }],
      }),
    }),
  );
  assert.equal(store.get("standalone-studio-shared-v1"), before);
  const result = await localApi("/api/projects/import", {
    method: "POST",
    body: JSON.stringify({
      name: "New",
      pages: [
        { name: "one", nodes: [], edges: [] },
        { name: "two", nodes: [], edges: [] },
      ],
    }),
  });
  assert.equal(result.ids.length, 2);
  const exported = await localApi(
    "/api/projects/" + result.project.id + "/export",
  );
  assert.deepEqual(
    exported.pages.map((p) => p.name),
    ["one", "two"],
  );
  const copy = await localApi("/api/projects/import", {
    method: "POST",
    body: JSON.stringify({ name: "copy", pages: exported.pages }),
  });
  assert.equal(copy.ids.length, 2);
  assert.notEqual(copy.ids[0], result.ids[0]);
});
test("deleting a project removes its pages and revisions without affecting other projects", async () => {
  const a = await localApi("/api/projects/import", {
    method: "POST",
    body: JSON.stringify({
      name: "To delete",
      pages: [{ name: "Page", nodes: [], edges: [] }],
    }),
  });
  const b = await localApi("/api/projects/import", {
    method: "POST",
    body: JSON.stringify({
      name: "Keep",
      pages: [{ name: "Safe", nodes: [], edges: [] }],
    }),
  });
  assert.equal(
    (await localApi("/api/projects/" + a.project.id, { method: "DELETE" }))
      .deletedPages,
    1,
  );
  await assert.rejects(
    localApi("/api/papers/" + a.ids[0]),
    (e) => e.status === 404,
  );
  assert.equal((await localApi("/api/papers/" + b.ids[0])).name, "Safe");
});
