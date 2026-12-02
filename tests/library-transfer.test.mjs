import test from "node:test";
import assert from "node:assert/strict";
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) || null,
  setItem: (k, v) => store.set(k, v),
};
const { localApi } = await import("../src/local-api.js");
test("library import keeps embedded icon, skips exact duplicates and rejects bad files atomically", async () => {
  const icon = "data:image/png;base64,iVBORw0KGgo=";
  const item = {
    name: "Custom firewall",
    description: "test",
    icon: "F",
    iconUrl: icon,
    color: "red",
    category: "Custom",
  };
  const result = await localApi("/api/components/import", {
    method: "POST",
    body: JSON.stringify({ components: [item, item] }),
  });
  assert.deepEqual(result, { imported: 1, skipped: 1 });
  const list = await localApi("/api/components");
  assert.equal(list.find((x) => x.name === item.name).iconUrl, icon);
  await assert.rejects(
    localApi("/api/components/import", {
      method: "POST",
      body: JSON.stringify({
        components: [
          { ...item, name: "Second" },
          { ...item, iconUrl: "https://invalid/icon.png" },
        ],
      }),
    }),
  );
  assert.equal(
    (await localApi("/api/components")).some((x) => x.name === "Second"),
    false,
  );
});
