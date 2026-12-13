import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseMeasure } from "../../src/application/recipes/measureParser";

describe("parseMeasure (TheMealDB import)", () => {
  it("reads an amount with a known unit", () => {
    assert.deepEqual(parseMeasure("200g"), { amount: 200, unit: "g" });
    assert.deepEqual(parseMeasure("1 tsp"), { amount: 1, unit: "tsp" });
    assert.deepEqual(parseMeasure("2 tablespoons"), { amount: 2, unit: "tbsp" });
    assert.deepEqual(parseMeasure("1,5 kg"), { amount: 1.5, unit: "kg" });
  });

  it("reads fractions", () => {
    assert.deepEqual(parseMeasure("1/2 can"), { amount: 0.5, unit: "can" });
  });

  it("treats a bare number as pieces", () => {
    assert.deepEqual(parseMeasure("3"), { amount: 3, unit: "piece" });
  });

  it("gives up on anything else, so the line becomes 'to taste'", () => {
    for (const measure of ["3/4 cup", "a pinch of", "to serve", "", "0"]) {
      assert.equal(parseMeasure(measure), null, measure);
    }
  });
});
