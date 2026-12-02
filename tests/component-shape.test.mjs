import { test } from "node:test";
import assert from "node:assert/strict";
import { componentShape } from "../src/component-shape.js";
test("renaming a built-in component does not change its shape", () => {
  assert.equal(
    componentShape({ templateId: "architecture-18", label: "External Client" }),
    "client",
  );
  assert.equal(
    componentShape({ templateId: "architecture-18", label: "My service" }),
    "client",
  );
  assert.equal(
    componentShape({ templateId: "architecture-0", label: "Database" }),
    "firewall",
  );
  assert.equal(
    componentShape({ shapeKind: "client", label: "Database" }),
    "client",
  );
  assert.equal(componentShape({ label: "Database" }), "database");
});
