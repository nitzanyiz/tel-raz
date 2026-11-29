const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { buildSite, load } = require("./helpers/build");

test("every download href resolves to a file in the build", () => {
  const out = buildSite("preview");
  const $ = load(out, "/support/guides/");
  const links = $("a[download]");
  const { items } = JSON.parse(fs.readFileSync(path.join(__dirname, "../src/content/downloads.json"), "utf8"));
  assert.strictEqual(links.length, items.length);
  links.each((_, el) => {
    const href = $(el).attr("href");
    assert.ok(href.startsWith("/files/"), href);
    assert.ok(fs.existsSync(path.join(out, decodeURIComponent(href))), `missing ${href}`);
  });
});

test("download badges reflect file type", () => {
  const $ = load(buildSite("preview"), "/support/guides/");
  const names = { pdf: "PDF", doc: "DOC", docx: "DOC", xls: "XLS", xlsx: "XLS" };
  $("a[download]").each((_, a) => {
    const ext = decodeURIComponent($(a).attr("href")).split(".").pop().toLowerCase();
    assert.strictEqual($(a).find(".badge").text(), names[ext] || ext.toUpperCase(), $(a).attr("href"));
  });
});
