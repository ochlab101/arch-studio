import { test } from "node:test";
import assert from "node:assert/strict";
import { arrangeLayers } from "../src/layers.js";
import { cleanDocument } from "../src/graph-actions.js";
test("front and back order groups, components and edges together and survive save", () => {
  const nodes = [
      { id: "g", type: "group" },
      { id: "c", type: "component" },
    ],
    edges = [{ id: "e", source: "c", target: "g" }];
  let first = arrangeLayers(nodes, edges, "edge", "e", "front");
  assert(first.edges[0].zIndex > first.nodes[1].zIndex);
  assert(first.nodes[1].zIndex > first.nodes[0].zIndex);
  let second = arrangeLayers(first.nodes, first.edges, "node", "c", "back");
  assert(second.nodes[1].zIndex < second.nodes[0].zIndex);
  assert(second.nodes[0].zIndex < second.edges[0].zIndex);
  const saved = JSON.parse(
    JSON.stringify(cleanDocument(second.nodes, second.edges)),
  );
  assert.equal(saved.edges[0].zIndex, second.edges[0].zIndex);
  assert.equal(saved.nodes[1].zIndex, second.nodes[1].zIndex);
  assert.equal(nodes[0].zIndex, undefined);
});
