# Call-center Cards Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the call-center page in the IPECS Cloud card style with its own layout and CMS form, sharing the building blocks with IPECS Cloud, without changing IPECS Cloud. It first goes up at a preview address, `/call-center-new/`, for the client to review; once they approve, it replaces `/call-center/` (Task 5).

**Architecture:** The four blocks of `layouts/ipecs-cloud.njk` move into Nunjucks macros in `partials/ipc-blocks.njk`. Both `layouts/ipecs-cloud.njk` and a new `layouts/call-center.njk` call them in their own order. The new page is `src/pages/call-center-new.md` (front matter only), edited through a new `special_pages` entry in Sveltia; the old `src/pages/call-center.md` stays untouched until Task 5.

**Tech Stack:** Eleventy 3 + Nunjucks, plain CSS (`src/assets/css/site.css`), Sveltia CMS (`src/admin/config.yml`), `node --test` + cheerio.

**Spec:** `docs/superpowers/specs/2026-11-29-call-center-cards-design.md`

## Global Constraints

- IPECS Cloud: rendered `<main>` identical to the baseline apart from whitespace and `ipc-grid--audience→tiles`, `ipc-grid--features→cards`, `ipc-grid--security→compact`; screenshots at 1280 and 390 px identical; `tests/ipecs-cloud.test.js` and its CMS form unchanged.
- No test contains or compares wording. Expectations come from front matter; texts are checked only for shown / not shown (see the header comment of `tests/ipecs-cloud.test.js`).
- Content uses "-", never "–".
- Until Task 5: `/call-center/` (file, menu, links) is untouched; `/call-center-new/` has `menu.inMenu: false` and `sitemap: false`. Every test and config entry names the preview through one constant/path so Task 5 is a rename.
- Don't touch other pages. Leave any unrelated uncommitted change (e.g. `src/assets/js/site.js`) out of the commits.
- Commit messages in the repo's style: Hebrew, prefixed `אתר:` / `תוכן:` / `בדיקות:` / `ממשק ניהול:`.
- Before serving locally, check for a leftover `eleventy --serve` (it overwrites `_site`); build checks into a scratch `--output`.

## Review Focus

1. Picture path with a space (`/assets/uploads/Analytics wallbord.webp`) - the page must build, the link checker must pass, the picture must show. Covered by `npm test` (check-links) in Task 2 and the screenshot in Task 4.
2. Editor empties a whole call-center section (no cards / no items) - the section disappears, no empty heading left. Test in Task 2.
3. Editor uses an icon name that doesn't exist or leaves it blank - the fallback icon is drawn. Test in Task 2.
4. Partners with exactly two tile cards - two centred columns on desktop, one column on phones; IPECS's four tiles unaffected. Screenshot check in Task 4.
5. Contact form switched off on call-center - the strip's button goes to `/contact/`. Test in Task 2.

---

### Task 1: Shared blocks; IPECS Cloud uses them, output unchanged

**Files:**
- Create: `src/_includes/partials/ipc-blocks.njk`
- Modify: `src/_includes/layouts/ipecs-cloud.njk`, `src/assets/css/site.css:752-760`
- Test: `tests/ipecs-cloud.test.js` (unchanged), baseline diff script in scratchpad

**Interfaces:**
- Produces (import with `{% import "partials/ipc-blocks.njk" as ipc with context %}` - `with context` is required, `cards(linked=true)` uses `collections.all`):
  - `ipc.overview(o)` - today's `<article class="prose ipc-overview…">` markup.
  - `ipc.cards(sec, key, style, reveal=false, linked=false)` - today's `cards` macro; the grid class becomes `ipc-grid ipc-grid--{{ style }}`, `style` ∈ `tiles | cards | compact`; `data-section="{{ key }}"` unchanged.
  - `ipc.band(cta, contactForm)` - today's `.ipc-band`, same show-rule (title and button filled).
  - `ipc.spots(h)` - today's highlights section.

- [ ] **Step 1: Take the baseline** - build HEAD into scratch (`npx @11ty/eleventy --output=<scratch>/before --quiet`), save `<main>` of `/ipecs-cloud/index.html`, and headless-Chrome screenshots of it at 1280×5200 and 390×9000 (serve `<scratch>/before` with `python3 -m http.server`). Reveal animations: screenshot with a style that forces `.reveal{opacity:1;transform:none}` or set `is-in` on all `[data-reveal]`.
- [ ] **Step 2: Move the four blocks into `ipc-blocks.njk`** with the signatures above; `ipecs-cloud.njk` becomes the imports + calls in today's order: overview, cards(audience,"audience","tiles",true), band, spots, cards(features,"features","cards",true,true), cards(security,"security","compact"), contact include.
- [ ] **Step 3: Rename the CSS modifiers** `.ipc-grid--audience`→`--tiles`, `--security`→`--compact` (features has no rules; `--cards` needs none).
- [ ] **Step 4: Compare** - rebuild into `<scratch>/after`; `diff` the two `<main>`s with whitespace collapsed and the three class renames applied to the baseline. Expected: no output. Screenshots: `cmp` identical (if not, view both and explain every difference before going on).
- [ ] **Step 5: Run** `npm test`. Expected: all pass, `tests/ipecs-cloud.test.js` untouched.
- [ ] **Step 6: Commit** - `אתר: אבני בניין משותפות לעמוד IPECS Cloud (ללא שינוי בתצוגה)`

### Task 2: Call-center page - content, layout, tests

**Files:**
- Create: `src/_includes/layouts/call-center.njk`, `src/pages/call-center-new.md`, `src/pages/call-center-new.11tydata.json` (`{ "layout": "layouts/call-center.njk" }`), `tests/call-center.test.js`
- Modify: `src/assets/css/site.css` (after the tiles rules), `tests/pages.test.js:9` (add `"/call-center-new/"` to `ROUTES`)

**Interfaces:**
- Consumes: Task 1 macros.
- Produces: front matter keys `overview, cta, queues, highlights, reports, partners` (shapes as IPECS's overview/cta/highlights and card sections: `{heading, subtitle, cards:[{icon,title,text}]}`).

- [ ] **Step 1: Write `tests/call-center.test.js`** by following `tests/ipecs-cloud.test.js` (same helpers: `fm`, `page`, `shown`, `drawn`, `editPage`/`buildEdited`), with `const SLUG = "call-center-new";` as the only place naming the page. Tests, all computed from front matter, no wording:
  - uses its own layout: `.content-layout` absent, one `.ipc-overview`.
  - overview: heading/text shown per fm, `.ipc-facts li` count = facts, icons drawn, picture src = `o.image` with alt.
  - section order: `$("main [data-section]").map(attr)` deep-equals `["queues","highlights","reports","partners"]`; `.ipc-band` comes after `.ipc-overview` and before `[data-section=queues]` in document order.
  - card styles: `[data-section=queues] .ipc-grid` has `ipc-grid--cards`, `reports` → `--compact`, `partners` → `--tiles`.
  - each card section: heading/subtitle shown per fm, `.ipc-card h3` count = cards, `p` count = cards with text, icons drawn; no card has a link.
  - highlights: spots count = items; tag/title/text shown per fm, `li` count = points, img src = image with alt.
  - band: title/text/button shown per fm, href `#contact`, `#contact form[name="contact"]` exists.
  - animations: queues and partners grids `data-reveal="late"`, cards `reveal` + `--i:N`; reports grid has no `data-reveal`.
  - editor mistakes (`buildEdited`): `queues.cards=[]` → no `[data-section=queues]`; `reports.heading=""` → no h2 there, cards stay; a fact with icon `"nope"` and one with no icon → drawn; `highlights.items[0].points=[]` and `tag=""` → no `ul`/`.ipc-tag`; then `main h2:empty, main h3:empty, main p:empty:not([role=status]), main ul:empty` count 0.
  - `contactForm=false` → no contact form, band href `/contact/`.
- [ ] **Step 2: Run** `node --test tests/call-center.test.js`. Expected: FAIL (page still uses the content layout).
- [ ] **Step 3: Create `src/pages/call-center-new.md`** - copy `title`, `intro`, `seoTitle`, `seoDescription` from `call-center.md`; `menu: { inMenu: false }`, `sitemap: false`, `contactForm: true`, `system: special`; no body. Content (exact copy; from the approved mock):

```yaml
overview:
  heading: קול סנטר מובנה במערכת IPECS Cloud
  text: מערכת IPECS Cloud מבית Ericsson-LG כוללת יכולות מובנות לניהול מוקדי שירות - תורים, נציגים, דוחות וניטור בזמן אמת - כחלק ממערכת התקשורת בענן, בלי לרכוש מערכת קול סנטר חיצונית.
  image: /assets/uploads/Analytics.webp
  alt: דוחות IPECS Analytics
  facts:
    - { icon: routing, text: ניהול תורים וניתוב שיחות }
    - { icon: people, text: בקרה על פעילות הנציגים }
    - { icon: chart, text: דוחות ומסכי Wallboard }
    - { icon: whatsapp, text: WhatsApp לצד השיחות }
cta:
  title: יתרון כלכלי משמעותי
  text: קול סנטר מתקדם כחלק מהמרכזיה - בלי לרכוש מערכות חיצוניות נפרדות.
  button: לקבלת הצעה
queues:
  heading: ניהול תורים ושיפור חוויית ההמתנה
  subtitle: מנגנונים לשיפור חוויית הלקוח ולייעול עבודת המוקד.
  cards:
    - { icon: clock, title: השמעת מיקום בתור, text: עדכון המתקשר לגבי מיקומו בתור ומצב ההמתנה - שקיפות ופחות חוסר ודאות. }
    - { icon: phone, title: שיחה חוזרת (Callback), text: הלקוח מבקש שיחה חוזרת במקום להמתין על הקו. }
    - { icon: mic, title: הודעות המתנה קוליות, text: מידע על השירותים, שעות הפעילות ועדכונים בזמן ההמתנה. }
    - { icon: routing, title: ניהול תורים, text: מעקב אחר שיחות ממתינות וניהול זרימת השיחות לנציגים. }
    - { icon: sliders, title: רמות נציגים (Agent Priority), text: חלוקת שיחות לפי רמות עדיפות ומדיניות השירות של הארגון. }
    - { icon: people, title: ניהול נציגים ושלוחות, text: מעקב אחר פעילות הנציגים, זמינותם וביצועיהם. }
highlights:
  heading: בקרה ותובנות על המוקד
  items:
    - tag: זמן אמת
      title: מסכי ניטור - Wallboards
      text: תמונת מצב עדכנית על פעילות המוקד למנהלים ולנציגים, עם מסכים שמותאמים לצורכי הארגון.
      points: [שיחות ממתינות, זמני המתנה וזמינות נציגים, ספי התראה שמדגישים חריגה או עומס]
      image: /assets/uploads/Analytics wallbord.webp
      alt: מסך Wallboard
    - tag: AI
      title: הקלטת שיחות ותמלול
      text: תיעוד השיחות עם הלקוחות, בקרת איכות והדרכת נציגים. התמלול הופך את השיחה לטקסט - קל לאתר מידע ולהפיק תובנות.
      points: [בקרת איכות השירות, הדרכת נציגים]
      image: /assets/uploads/AI2.webp
      alt: תמלול שיחה
    - tag: רב-ערוצי
      title: WhatsApp במערך השירות
      text: פניות והודעות WhatsApp בממשק IPECS ONE, לצד פעילות המוקד הטלפוני - בסביבת עבודה אחת.
      points: [כל התקשורת עם הלקוח במקום אחד, שירות נגיש, מהיר ונוח]
      image: /assets/uploads/Message.webp
      alt: WhatsApp בממשק IPECS ONE
reports:
  heading: דוחות מתקדמים וניתוח ביצועים
  subtitle: תמונה מפורטת על פעילות המוקד, איכות השירות ויעילות העבודה.
  cards:
    - { icon: people, title: דוחות שלוחות ונציגים, text: פעילות השיחות והביצועים של כל שלוחה ונציג. }
    - { icon: routing, title: דוחות תורים, text: שיחות שנכנסו, נענו וננטשו, וזמני המתנה. }
    - { icon: phone, title: דוחות שיחות, text: שיחות נכנסות, יוצאות, שלא נענו ושננטשו. }
    - { icon: trend, title: דוחות עומסים, text: שעות ותקופות עמוסות - לתכנון כוח האדם. }
    - { icon: mail, title: שליחת דוחות מתוזמנת, text: הפקה ושליחה אוטומטית בדוא״ל במועדים קבועים. }
partners:
  heading: פתרונות קול סנטר נוספים ואינטגרציות
  subtitle: פתרונות ייעודיים דרך שותפים עסקיים, לצרכים מורכבים ומתקדמים יותר.
  cards:
    - { icon: headset, title: אספייר (Aspire), text: תהליכי שירות מתקדמים, ניהול שיחות ותורים ואינטגרציה ל-CRM. }
    - { icon: link, title: קול טק (Call Tech), text: שיחה חוזרת, ניהול תורים וחיבור למערכות הארגון. }
```
  Write it in the file's normal block YAML style (as `ipecs-cloud.md`), quoting values that need it.
- [ ] **Step 4: Create `layouts/call-center.njk`** - same front-matter header as `ipecs-cloud.njk` (`layout: layouts/page.njk`, `wide: true`) plus calls: `overview(overview)`, `band(cta, contactForm)`, `cards(queues,"queues","cards",true)`, `spots(highlights)`, `cards(reports,"reports","compact")`, `cards(partners,"partners","tiles",true)`, contact include as in IPECS. Add `call-center-new.11tydata.json`.
- [ ] **Step 5: CSS** - a `tiles` grid with exactly two cards: two columns, `max-width: 760px`, centred (`.ipc-grid--tiles:has(> :nth-child(2):last-child)`); keep one column under 520px.
- [ ] **Step 6: Add `/call-center-new/` to `ROUTES`** in `tests/pages.test.js`.
- [ ] **Step 7: Run** `node --test tests/call-center.test.js tests/pages.test.js tests/check-links.test.js`. Expected: PASS. `tests/cms.test.js` is expected to fail until Task 3 (the new page is `special` without a form).
- [ ] **Step 8: Commit** - `אתר: עמוד קול סנטר חדש בעיצוב הכרטיסים (תצוגה מקדימה ב-call-center-new)`

### Task 3: CMS form for call-center

**Files:**
- Modify: `src/admin/config.yml` (new `call-center` entry (file `src/pages/call-center-new.md`) under `special_pages`, after `ipecs-cloud`; update the comment at line ~268 listing the special pages), `tests/cms.test.js:69` and a new form/shape test pair modelled on the IPECS ones (~line 201-245), `.claude/skills/add-page/SKILL.md:61` (list `call-center` among special pages)

**Interfaces:**
- Consumes: Task 2 front matter keys.
- Form label during preview: `פתרונות קול סנטר (עיצוב חדש)`.

- [ ] **Step 1: Tests** - add `"call-center-new"` to `SPECIAL_PAGES`; add `the call-center page has its own form with fixed sections` (field names = front-matter keys; `system`/`sitemap` hidden; `overview, cta, queues, highlights, reports, partners` are `object`; every icon option drawn by `icons.njk`; highlight `image` widget is `image`; no card has a `link` field) and `call-center content has the shape the template expects` (required: overview heading+text, fact text, alt when picture, cards title+text, cta title+button, highlight title+text+image+alt). No wording.
- [ ] **Step 2: Run** `node --test tests/cms.test.js`. Expected: FAIL (no entry).
- [ ] **Step 3: Add the form** - label `פתרונות קול סנטר (עיצוב חדש)`, file `src/pages/call-center-new.md`, `format: frontmatter`; fields mirror the IPECS entry (reuse `*ipc_icons`), section labels: `אזור 1: פתיחה`, `אזור 2: פס הצעת מחיר (כהה)`, `אזור 3: ניהול תורים`, `אזור 4: בקרה ותובנות (טקסט ותמונה)`, `אזור 5: דוחות`, `אזור 6: פתרונות נוספים`; same hints as their IPECS counterparts; then contactForm, menu, seoTitle, seoDescription, hidden system/sitemap.
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: Commit** - `ממשק ניהול: טופס עריכה לעמוד קול סנטר (עמודים מיוחדים)`

### Task 4: Final checks

- [ ] **Step 1:** Repeat Task 1 Step 4 against the final tree - IPECS `<main>` and screenshots still identical to the baseline.
- [ ] **Step 2:** Screenshot /call-center/ at 1280 and 390 px; compare with the approved mock (`/mock-call-center/`); check the Wallboard picture shows and partners are two centred cards (one column on phone).
- [ ] **Step 3:** Run `scripts/behavior-check.sh` and the `test-site` skill's CMS check (call-center form opens in Sveltia, a save round-trips the front matter without losing keys). Expected: all PASS.
- [ ] **Step 4:** Stop the mock server on port 8765.
- [ ] **Step 5:** With the owner's OK, `git push origin master`; when Netlify's master deploy is done, open https://master--tel-raz.netlify.app/call-center-new/ and confirm it matches the local screenshots; hand the link to the owner for the client.

### Task 5: Swap in after client approval (only when the owner says so)

**Files:** `git mv src/pages/call-center-new.md src/pages/call-center.md` (replacing the old one), `call-center-new.11tydata.json` → `call-center.11tydata.json`; `src/admin/config.yml` (file path, label `פתרונות קול סנטר`); `tests/call-center.test.js` (`SLUG`), `tests/cms.test.js` (`SPECIAL_PAGES`), `tests/pages.test.js` (`ROUTES`).

- [ ] **Step 0:** `git grep -n call-center-new` and handle every hit: `tests/cms.test.js` (`SPECIAL_PAGES` and `const CC`), `tests/call-center.test.js` (`SLUG`; delete the "preview address" test), `tests/pages.test.js` (`ROUTES`), config.yml comments, `.claude/skills/add-page/SKILL.md`.
- [ ] **Step 0b:** in the `call-center` form set `{ name: sitemap, widget: hidden, default: true }` (it is `false` during the preview) - otherwise a save could drop the live page from the sitemap and the link dropdowns. Add a cms test: each special form's hidden `sitemap` default equals its page's front-matter `sitemap`.
- [ ] **Step 0c:** docs: `docs/developer-setup.md` (special pages list; blocks live in `partials/ipc-blocks.njk`, styles tiles/cards/compact) and the editor guide `docs/מדריך-ניהול-האתר.md` (a section for the call-center form; drop `call-center` from the "pages without a picture" list).
- [ ] **Step 1:** Do the renames; restore the old page's `menu` block (`inMenu: true, parent: advanced, order: 2, title: פתרונות קול סנטר`) and `sitemap: true`; fold in any text edits made during review.
- [ ] **Step 2:** `npm test` + behavior check; /call-center/ shows the new design and is in the menu; /call-center-new/ no longer exists (no redirect - master is not production).
- [ ] **Step 3: Commit** - `אתר: עמוד קול סנטר בעיצוב החדש במקום הישן`; push with the owner's OK.
