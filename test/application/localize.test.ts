import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { localized } from "../../src/application/shared/localize";

describe("localized", () => {
  const translations = { hu: { name: "Hagyma" } };

  it("gives the translation in the asked language", () => {
    assert.equal(localized("Onion", "name", translations, "hu"), "Hagyma");
  });

  it("gives the English text when English is asked for", () => {
    assert.equal(localized("Onion", "name", translations, "en"), "Onion");
  });

  it("falls back to the English text when there's no translation", () => {
    assert.equal(localized("Garlic", "name", {}, "hu"), "Garlic");
    assert.equal(localized("Garlic", "name", undefined, "hu"), "Garlic");
  });

  it("keeps an empty field empty", () => {
    assert.equal(localized(null, "name", translations, "hu"), null);
  });
});
