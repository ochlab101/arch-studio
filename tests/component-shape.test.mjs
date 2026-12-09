import { test } from "node:test";
import assert from "node:assert/strict";
import { componentShape } from "../src/component-shape.js";
import { glyph } from "../src/isometric.js";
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

const technologyIcon = "data:image/png;base64,iVBORw0KGgo=";

test("renamed database keeps cylinder when technology icon changes", () => {
  const data = { shapeKind: "database", label: "Customer records" };
  for (const iconUrl of ["", technologyIcon, "data:image/webp;base64,AAAA"]) {
    const svg = glyph(componentShape(data), undefined, iconUrl);
    assert.match(svg, /<ellipse cx="90" cy="35" rx="38"/);
    assert.doesNotMatch(svg, /M31 52/);
    if (iconUrl) {
      assert.ok(svg.includes(`href="${iconUrl}"`));
      assert.match(svg, /x="76" y="21" width="28" height="28"/);
      assert.doesNotMatch(svg, /x="72" y="47"/);
    } else assert.doesNotMatch(svg, /<image /);
  }
});

test("technology icons preserve specialized shapes and reject unsafe URLs", () => {
  for (const kind of ["client", "people", "bot", "attacker"]) {
    const svg = glyph(kind, undefined, technologyIcon);
    assert.doesNotMatch(svg, /M31 52/);
    assert.ok(svg.includes(`href="${technologyIcon}"`));
  }
  assert.match(glyph("server", undefined, technologyIcon), /M31 52/);
  assert.doesNotMatch(glyph("database", undefined, 'https://example.com/icon.png'), /<image /);
});
