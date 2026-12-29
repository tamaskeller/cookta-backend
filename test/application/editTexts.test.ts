import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { editTexts, mergeTranslations } from "../../src/application/shared/editTexts";

const current = { hu: { title: "Hagymaleves", description: "Laktató leves." } };

describe("editTexts (which language a sent text belongs to)", () => {
  it("edits the English text for an English client, and leaves the translation alone", () => {
    const { source, translations } = editTexts({ texts: { title: "French onion soup" }, translations: undefined }, current, "en");
    assert.deepEqual(source, { title: "French onion soup" });
    assert.deepEqual(translations, current);
  });

  it("edits both languages when translations are sent along", () => {
    const sent = { texts: { title: "French onion soup" }, translations: { hu: { title: "Francia hagymaleves" } } };
    const { source, translations } = editTexts(sent, current, "en");
    assert.deepEqual(source, { title: "French onion soup" });
    assert.deepEqual(translations, { hu: { title: "Francia hagymaleves", description: "Laktató leves." } });
  });

  it("edits the translation for a client that was shown the translation", () => {
    const { source, translations } = editTexts({ texts: { title: "Francia hagymaleves" }, translations: undefined }, current, "hu");
    assert.deepEqual(source, {}, "the English title stays");
    assert.equal(translations.hu?.title, "Francia hagymaleves");
  });

  it("changes nothing when a Hungarian response is sent back as it came", () => {
    const sent = { texts: { ...current.hu, instructions: undefined }, translations: current };
    assert.deepEqual(editTexts(sent, current, "hu"), { source: {}, translations: current });
  });

  it("takes the sent translation when the text next to it is unchanged", () => {
    const sent = { texts: { title: "Hagymaleves" }, translations: { hu: { title: "Francia hagymaleves" } } };
    const { source, translations } = editTexts(sent, current, "hu");
    assert.deepEqual(source, {});
    assert.equal(translations.hu?.title, "Francia hagymaleves");
  });

  it("edits the text itself when it has no translation, whatever language the client reads", () => {
    const { source, translations } = editTexts({ texts: { title: "Nagyi levese" }, translations: undefined }, {}, "hu");
    assert.deepEqual(source, { title: "Nagyi levese" });
    assert.deepEqual(translations, {});
  });

  it("clears a text in every language", () => {
    const { source, translations } = editTexts({ texts: { description: "" }, translations: undefined }, current, "hu");
    assert.deepEqual(source, { description: "" });
    assert.deepEqual(translations, { hu: { title: "Hagymaleves" } });
  });
});

describe("mergeTranslations", () => {
  it("keeps what isn't sent, and removes what is sent empty", () => {
    assert.deepEqual(mergeTranslations(current, { hu: { title: null } }), { hu: { description: "Laktató leves." } });
    assert.deepEqual(mergeTranslations(current, { hu: { title: "", description: null } }), {});
    assert.deepEqual(mergeTranslations(undefined, undefined), {});
  });
});
