const test = require("node:test");
const assert = require("node:assert");
const { buildSite, load } = require("./helpers/build");

const home = (name) => load(buildSite(name), "/");

test("menu order follows the pages' menu settings", () => {
  const { expectedMenu } = require("./helpers/menu-data");
  const site = JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname, "../src/content/site.json"), "utf8"));
  const $ = home("preview");
  const labels = $(".site-header nav .nav-top > li > .nav-link, .site-header nav .nav-top > li > .nav-trigger")
    .map((_, el) => $(el).text().trim())
    .get();
  assert.deepStrictEqual(labels, expectedMenu(site).map((n) => n.title));
  assert.ok(labels.length >= 2);
});
test("phone button", () => {
  const $ = home("preview");
  const site = JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname, "../src/content/site.json"), "utf8"));
  const btn = $(".phone-btn").first();
  assert.strictEqual(btn.attr("href"), `tel:${site.phoneDial}`);
  assert.ok(btn.text().includes(site.phoneDisplay));
});

test("noindex only on preview", () => {
  assert.strictEqual(home("preview")('meta[name="robots"][content="noindex"]').length, 1);
  assert.strictEqual(home("prod")('meta[name="robots"][content="noindex"]').length, 0);
});

test("canonical", () => {
  assert.strictEqual(home("prod")('link[rel="canonical"]').attr("href"), "https://tel-raz.com/");
});

test("json-ld", () => {
  const data = JSON.parse(home("prod")('script[type="application/ld+json"]').text());
  assert.strictEqual(data["@type"], "LocalBusiness");
  const site = JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname, "../src/content/site.json"), "utf8"));
  assert.strictEqual(data.telephone, site.phoneDial);
  assert.deepStrictEqual(data.alternateName, [site.logoText, ...site.alternateNames]);
  assert.strictEqual(data.address["@type"], "PostalAddress");
  assert.strictEqual(data.address.addressCountry, "IL");
  assert.strictEqual(`${data.address.streetAddress}, ${data.address.addressLocality}`, site.address);
  assert.strictEqual(data.openingHours, undefined);
  assert.ok(data.sameAs.includes(site.googleProfile));
});

test("json-ld leaves out unfilled names, address and profile links", () => {
  const data = JSON.parse(home("empty")('script[type="application/ld+json"]').text());
  for (const key of ["alternateName", "address", "sameAs", "openingHours"]) assert.strictEqual(data[key], undefined, key);
});

test("home title comes from the home page's SEO title", () => {
  const homeData = JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname, "../src/content/home.json"), "utf8"));
  assert.strictEqual(home("prod")("title").text(), homeData.seoTitle);
});

test("logo alt names both the logo's wording and the company name", () => {
  const site = JSON.parse(require("node:fs").readFileSync(require("node:path").join(__dirname, "../src/content/site.json"), "utf8"));
  const $ = home("prod");
  $('img[src="/assets/img/logo.png"]').each((_, el) => {
    const alt = $(el).attr("alt");
    assert.ok(alt.includes(site.logoText) && alt.includes(site.name), alt);
  });
});

test("empty settings hide elements", () => {
  const $ = home("empty");
  assert.strictEqual($(".whatsapp-fab").length, 0);
  assert.strictEqual($('a[href^="mailto:"]').length, 0);
  assert.strictEqual($('a[href=""]').length, 0);
  assert.strictEqual($(".social a").length, 0);
});

test("filled settings show whatsapp and email", () => {
  const $ = home("preview");
  assert.strictEqual($(".whatsapp-fab").attr("href"), "https://wa.me/97297601760");
  assert.ok($('a[href="mailto:info@tel-raz.com"]').length > 0);
});

test("skip link and landmarks", () => {
  const $ = home("preview");
  assert.strictEqual($('.skip-link[href="#main"]').length, 1);
  assert.strictEqual($("main#main").length, 1);
});

test("menu labels never wrap inside the bar", () => {
  const css = require("node:fs").readFileSync(require("node:path").join(buildSite("preview"), "assets/css/site.css"), "utf8");
  assert.match(css, /\.nav-link, \.nav-trigger \{[^}]*white-space: nowrap/);
});


test("404 and thanks pages are noindex without a canonical, even in production", () => {
  for (const url of ["/404.html", "/thanks/"]) {
    const $ = load(buildSite("prod"), url);
    assert.strictEqual($('meta[name="robots"][content="noindex"]').length, 1, url);
    assert.strictEqual($('link[rel="canonical"]').length, 0, url);
  }
  assert.strictEqual(home("prod")('link[rel="canonical"]').length, 1);
});
