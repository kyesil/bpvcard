---
version: 1
slug: "src-pages-card-tsx"
primary_target: "src/pages/card.tsx"
related_targets: ["src/panel/app.tsx"]
---

# Card page and panel

Scope: public card page (/q/:code, phone first) and the admin panel (/panel, desktop first). Mode: operate.

## Direction contract

THESIS: the printed identity manual as a working product. The receiver meets the person's card itself, then the actions. Refuses the dark link-in-bio profile and the dashboard of tinted cards.

OWN-WORLD: cool near-white sheets, navy ink #102F38, one orange mark, Source Sans 3 in four weights, hairline divisions. The only large colour on a card page is the company's own.

STORY: the visitor recognises the person, calls or writes, and saves the contact. The admin sees who is published, who waits and when a waiting card is deleted.

FIRST VIEWPORT: card page at 390 px: a full-width field in the company colour with the 85:55 proportion of a printed card, logo top left, photo top right, name and role at the foot. Below it call, WhatsApp and email as three equal buttons, then a full-width save button. Panel: navy sidebar, list of people with status, search and filter above it.

FORM: identity manual, position 6 of 7, seed:5cd0a66e19a73a63. Signature move: the header is the card at true proportion, the same object that is later printed.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Decisions
- Panel uses a list, not a grid of cards.
- Print page is public and linked from the card page (client decision).
- Missing photo, logo, phone or note leaves no gap.
