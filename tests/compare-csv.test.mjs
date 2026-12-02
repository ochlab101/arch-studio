import { test } from "node:test";
import assert from "node:assert/strict";
import { comparisonCsv } from "../src/compare-csv.js";
test("CSV preserves Unicode, commas and quotes and protects spreadsheet formulas", () => {
  const csv = comparisonCsv([
    ["Component / group", "Added", 'Нэр, "A"'],
    ["Connection", "Changed", "=1+1"],
  ]);
  assert(csv.startsWith("\uFEFF"));
  assert(csv.includes('"Нэр, ""A"""'));
  assert(csv.includes('"\'=1+1"'));
});
