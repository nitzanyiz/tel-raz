# Call-center page in the IPECS Cloud card style - design

## Why
/call-center/ is one long Markdown article. The owner wants it to look and work like
/ipecs-cloud/: an overview with picture and short facts, a dark quote strip, card grids
with icons and alternating picture blocks - edited through its own CMS form.

## Goals
- /call-center/ rendered from structured front matter with its own layout and CMS form.
- The building blocks shared with IPECS Cloud live once, in `partials/ipc-blocks.njk`.
- Editors can edit every text, card, icon and picture later.

## Non-goals
- No other page changes. No combined "product page" layout, no CMS page type, no
  editor-controlled section order (only these two pages will ever use this design).
- No design changes to IPECS Cloud.

## Anti-goals (failure even if it "works")
- **IPECS Cloud changes in any way a visitor or editor can see.** Its rendered HTML must
  be identical to today's apart from whitespace and the three grid modifier class names
  (`ipc-grid--audience/features/security` → `ipc-grid--tiles/cards/compact`); its
  screenshots at 1280px and 390px must match; its tests and CMS form stay unchanged.
- **Tests that assume text content.** No test may contain or compare against any wording
  (headings, card texts, button labels). Expectations come from the front matter, and
  texts are checked only for being shown or not.

## Approaches considered
- A1. One combined layout used by both pages, section order per page - dropped: little
  gain for two pages, and it reworks a working page.
- A2. CMS "product pages" group where editors create such pages - dropped: only two pages.
- B. Keep Markdown, auto-turn lists into cards - dropped: no icons, no picture blocks.
- **Chosen: separate layouts + shared blocks.** `layouts/ipecs-cloud.njk` and a new
  `layouts/call-center.njk` each list their blocks in their own order (about 10 lines each).

## Shared blocks (`src/_includes/partials/ipc-blocks.njk`)
| Macro | Draws |
|---|---|
| `overview(o)` | heading, text, optional picture, short facts |
| `cards(sec, key, style, reveal=false, linked=false)` | `<section data-section=key>` heading, subtitle, card grid in style `tiles` / `cards` / `compact` |
| `band(cta, contactForm)` | dark strip; button to `#contact` or `/contact/` |
| `spots(h)` | picture blocks, alternating sides (`data-section="highlights"`) |

Every block renders nothing when it has nothing to show (same rules as today).
Card style becomes its own CSS modifier, independent of the section name. New CSS: a
`tiles` grid with exactly two cards is two centred columns (partners).

## Preview first
The new page first goes up at `/call-center-new/` (`src/pages/call-center-new.md`, not in
the menu, `sitemap: false`) so the owner can send the client a link from the master
deploy (https://master--tel-raz.netlify.app/call-center-new/). The current
`/call-center/` stays untouched. After the client approves, the new page takes over
`/call-center/` (rename, menu back on). No redirect from the preview address: master is not production.

## Call-center page
Order: overview → band → `queues` (cards) → `highlights` (spots) → `reports` (compact)
→ `partners` (tiles) → contact form. Front matter keys: title, intro, overview, cta,
queues, highlights, reports, partners, contactForm, menu, seoTitle, seoDescription,
system (`special`), sitemap. Menu position and SEO description unchanged; the old
`images`, `imagePosition`, `items` and the Markdown body go. Content = the shortened
wording from the approved mock (editable later); "-" not "–" (site convention).

## CMS
New `call-center` entry in `special_pages` ("פתרונות קול סנטר"), sections as objects in
page order, labels matching the content, same icon list (`*ipc_icons`). IPECS Cloud
form unchanged.

## Tests
- `tests/call-center.test.js`, in the style of `tests/ipecs-cloud.test.js`: no wording anywhere.
- `tests/cms.test.js`: call-center in `SPECIAL_PAGES`, form/front-matter match, shape test.
- `tests/pages.test.js`: `/call-center/` in `ROUTES`.
- `tests/ipecs-cloud.test.js`: unchanged and passing.

## Left to the builder
CSS details of the modifier rename; macro internals; how the baseline comparison is scripted.
