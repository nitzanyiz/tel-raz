// The new call-center page (/call-center/): fixed
// sections - overview, quote strip, queues, highlights, reports, partners - filled
// from front matter, built from the blocks it shares with IPECS Cloud.
// Expectations are computed from the front matter, and texts are only checked
// for being shown or not, never for what they say: editors change the wording
// freely, and that must never fail a test.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const YAML = require("yaml");
const cheerio = require("cheerio");
const { buildSite, load, ROOT } = require("./helpers/build");
const { buildCopy } = require("./helpers/build-copy");

const SLUG = "call-center"; // the only place naming the page
const FILE = path.join(ROOT, `src/pages/${SLUG}.md`);
const fm = () => YAML.parse(fs.readFileSync(FILE, "utf8").match(/^---\n([\s\S]*?)\n---/)[1]);
const page = () => load(buildSite("preview"), `/${SLUG}/`);
const txt = ($, el) => $(el).text().replace(/\s+/g, " ").trim();
const filled = (v) => typeof v === "string" && v.trim() !== "";
function shown($, el, value, what) {
  if (filled(value)) assert.ok($(el).length === 1 && txt($, el) !== "", `${what} shown`);
  else assert.strictEqual($(el).length, 0, `${what}: nothing when empty`);
}
function buildEdited(change) {
  let $;
  const r = buildCopy(
    (dir) => {
      const file = path.join(dir, `src/pages/${SLUG}.md`);
      const [, raw, body] = fs.readFileSync(file, "utf8").match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
      const data = YAML.parse(raw);
      change(data);
      fs.writeFileSync(file, `---\n${YAML.stringify(data)}---\n${body}`);
    },
    (out) => { $ = cheerio.load(fs.readFileSync(path.join(out, `${SLUG}/index.html`), "utf8")); }
  );
  assert.ok(r.ok, r.output);
  return $;
}
const drawn = ($, scope) => $(scope).find(".ipc-ico").each((_, e) => assert.ok($(e).find("svg").children().length > 0, "icon drawn"));
const CARD_SECTIONS = { queues: "cards", reports: "compact", partners: "tiles" };

test("uses its own layout, not the generic content layout", () => {
  const $ = page();
  assert.strictEqual($(".content-layout").length, 0);
  assert.strictEqual($(".ipc-overview").length, 1);
  assert.strictEqual($("h1").length, 1);
});

test("overview: heading, text, picture and facts from front matter", () => {
  const $ = page(), o = fm().overview;
  shown($, ".ipc-overview h2", o.heading, "heading");
  shown($, ".ipc-overview__text", o.text, "text");
  assert.strictEqual($(".ipc-facts li").length, (o.facts || []).length, "facts");
  drawn($, ".ipc-facts");
  const img = $(".ipc-overview__img");
  if (o.image) {
    assert.strictEqual(img.attr("src"), o.image);
    assert.ok(img.is("[alt]"), "picture has alt");
  } else assert.strictEqual(img.length, 0);
});

test("sections come in the page's order: overview, strip, queues, highlights, reports, partners", () => {
  const $ = page();
  assert.deepStrictEqual($("main [data-section]").map((_, e) => $(e).attr("data-section")).get(), ["queues", "highlights", "reports", "partners"]);
  const order = $("main .ipc-overview, main .ipc-band, main [data-section=queues]").map((_, e) => $(e).attr("class")).get();
  assert.deepStrictEqual(order.map((c) => c.split(" ").find((k) => ["ipc-overview", "ipc-band", "ipc-section"].includes(k))), ["ipc-overview", "ipc-band", "ipc-section"]);
});

test("card sections: style, heading, subtitle and cards from front matter, no links", () => {
  const $ = page(), d = fm();
  for (const [key, style] of Object.entries(CARD_SECTIONS)) {
    const sec = $(`[data-section="${key}"]`);
    assert.strictEqual(sec.length, 1, key);
    assert.ok(sec.find(".ipc-grid").hasClass(`ipc-grid--${style}`), `${key} is ${style}`);
    shown($, sec.find("h2"), d[key].heading, `${key} heading`);
    shown($, sec.find(".ipc-sub"), d[key].subtitle, `${key} subtitle`);
    assert.strictEqual(sec.find(".ipc-card h3").length, d[key].cards.length, `${key} titles`);
    assert.strictEqual(sec.find(".ipc-card p").length, d[key].cards.filter((c) => filled(c.text)).length, `${key} texts`);
    assert.strictEqual(sec.find(".ipc-card a").length, 0, `${key}: no links`);
    drawn($, sec);
  }
});

test("highlights: tag, title, text, points and picture from front matter", () => {
  const $ = page(), h = fm().highlights;
  shown($, '[data-section="highlights"] h2', h.heading, "heading");
  const spots = $(".ipc-spot");
  assert.strictEqual(spots.length, h.items.length);
  spots.each((i, e) => {
    const it = h.items[i], s = $(e);
    shown($, s.find(".ipc-tag"), it.tag, `item ${i} tag`);
    shown($, s.find("h3"), it.title, `item ${i} title`);
    shown($, s.find(".ipc-spot__text > p"), it.text, `item ${i} text`);
    assert.strictEqual(s.find("li").length, (it.points || []).length, `item ${i} points`);
    assert.strictEqual(s.find("img").attr("src"), it.image);
    assert.ok(s.find("img").is("[alt]"), `item ${i} picture has alt`);
  });
});

test("quote strip: title, text and a button to the contact form", () => {
  const $ = page(), c = fm().cta;
  shown($, ".ipc-band strong", c.title, "title");
  shown($, ".ipc-band span", c.text, "text");
  shown($, ".ipc-band a", c.button, "button");
  assert.strictEqual($(".ipc-band a").attr("href"), "#contact");
  assert.strictEqual($('#contact form[name="contact"]').length, 1);
});

test("entrance animations: queues and partners cards rise in one by one; reports don't", () => {
  const $ = page();
  for (const key of ["queues", "partners"]) {
    const grid = $(`[data-section="${key}"] .ipc-grid`);
    assert.strictEqual(grid.attr("data-reveal"), "early", key);
    grid.find(".ipc-card").each((i, c) => {
      assert.ok($(c).hasClass("reveal"), `${key} card ${i}`);
      assert.strictEqual($(c).attr("style"), `--i:${i}`);
    });
  }
  assert.strictEqual($('[data-section="reports"] .ipc-grid').attr("data-reveal"), undefined);
  $(".ipc-spot").each((_, e) => assert.strictEqual($(e).attr("data-reveal"), "late"));
});

test("editor mistakes don't break the page", () => {
  const $ = buildEdited((d) => {
    d.queues.cards = [];
    d.reports.heading = "";
    d.overview.facts[0].icon = "nope";
    delete d.overview.facts[1].icon;
    d.highlights.items[0].points = [];
    d.highlights.items[0].tag = "";
  });
  assert.strictEqual($('[data-section="queues"]').length, 0, "a section with no cards disappears");
  assert.strictEqual($('[data-section="reports"] h2').length, 0, "empty heading renders nothing");
  assert.strictEqual($('[data-section="reports"] .ipc-card').length, fm().reports.cards.length, "cards stay");
  drawn($, ".ipc-facts");
  assert.strictEqual($(".ipc-spot").first().find(".ipc-tag, ul").length, 0, "no empty tag or list");
  assert.strictEqual($("main h2:empty, main h3:empty, main p:empty:not([role=status]), main ul:empty").length, 0);
});

test("without the contact form, the strip's button goes to the contact page", () => {
  const $ = buildEdited((d) => { d.contactForm = false; });
  assert.strictEqual($('form[name="contact"]').length, 0);
  assert.strictEqual($(".ipc-band a").attr("href"), "/contact/");
});

test("the page is public: in the sitemap, indexable, with a canonical address", () => {
  assert.strictEqual(fm().sitemap, true);
  const prod = load(buildSite("prod"), `/${SLUG}/`);
  assert.strictEqual(prod('link[rel="canonical"]').attr("href"), `https://tel-raz.com/${SLUG}/`);
  assert.strictEqual(prod('meta[name="robots"][content="noindex"]').length, 0);
  const sitemap = fs.readFileSync(path.join(buildSite("prod"), "sitemap.xml"), "utf8");
  assert.ok(sitemap.includes(`https://tel-raz.com/${SLUG}/`));
});

