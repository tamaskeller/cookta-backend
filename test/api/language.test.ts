import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import express from "express";
import { negotiateLanguage } from "../../src/api/middleware/language";

describe("negotiateLanguage", () => {
  let server: ReturnType<ReturnType<typeof express>["listen"]>;
  let url: string;

  before(async () => {
    const app = express();
    app.use(negotiateLanguage);
    app.get("/", (req, res) => res.json({ language: req.language }));
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    url = `http://localhost:${(server.address() as AddressInfo).port}/`;
  });

  after(() => server.close());

  const ask = async (acceptLanguage?: string) => {
    const response = await fetch(url, { headers: acceptLanguage ? { "Accept-Language": acceptLanguage } : {} });
    return { ...(await response.json()), headers: response.headers };
  };

  it("picks Hungarian when the client asks for it, regional variants included", async () => {
    assert.equal((await ask("hu")).language, "hu");
    assert.equal((await ask("hu-HU,en;q=0.8")).language, "hu");
  });

  it("picks the client's preferred language of the two", async () => {
    assert.equal((await ask("en-US,hu;q=0.5")).language, "en");
  });

  it("falls back to English for other languages and without the header", async () => {
    assert.equal((await ask("de-DE")).language, "en");
    assert.equal((await ask()).language, "en");
  });

  it("tells caches and clients which language it answered in", async () => {
    const { headers } = await ask("hu");
    assert.equal(headers.get("content-language"), "hu");
    assert.match(headers.get("vary") ?? "", /Accept-Language/);
  });
});
