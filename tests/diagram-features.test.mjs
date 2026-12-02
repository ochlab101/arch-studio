import test from "node:test";
import assert from "node:assert/strict";
import {
  compareDocuments,
  createGroupTemplate,
  instantiateGroup,
} from "../src/diagram-features.js";
test("group captures contained nodes and internal links and remaps identifiers", () => {
  const g = {
    id: "g",
    type: "group",
    position: { x: 0, y: 0 },
    style: { width: 300, height: 300 },
    data: { label: "DMZ" },
  };
  const a = {
    id: "a",
    position: { x: 20, y: 20 },
    style: { width: 40, height: 40 },
    data: { label: "WAF" },
  };
  const b = {
    id: "b",
    position: { x: 100, y: 30 },
    style: { width: 40, height: 40 },
    data: { label: "LB" },
  };
  const c = {
    id: "c",
    position: { x: 500, y: 30 },
    style: { width: 40, height: 40 },
    data: {},
  };
  const doc = createGroupTemplate(
    g,
    [g, a, b, c],
    [
      { id: "ab", source: "a", target: "b", data: {} },
      { id: "bc", source: "b", target: "c", data: {} },
    ],
  );
  assert.equal(doc.nodes.length, 3);
  assert.equal(doc.edges.length, 1);
  let i = 0;
  const copy = instantiateGroup(doc, () => String(++i));
  assert.equal(copy.edges.length, 1);
  assert.ok(copy.nodes.some((n) => n.id === copy.edges[0].source));
  assert.notEqual(copy.edges[0].source, "a");
});
test("comparison reports added, changed and removed without selection noise", () => {
  const a = { id: "a", position: { x: 1, y: 2 }, data: { label: "A" } },
    b = { id: "b", position: { x: 0, y: 0 }, data: { label: "B" } };
  const rows = compareDocuments(
    { nodes: [a, b], edges: [] },
    {
      nodes: [
        { ...a, selected: true },
        { id: "c", position: { x: 0, y: 0 }, data: { label: "C" } },
      ],
      edges: [],
    },
  );
  assert.deepEqual(rows.map((x) => x.status).sort(), ["added", "removed"]);
  const changed = compareDocuments(
    { nodes: [a], edges: [] },
    { nodes: [{ ...a, position: { x: 2, y: 2 } }], edges: [] },
  );
  assert.equal(changed[0].status, "changed");
});
