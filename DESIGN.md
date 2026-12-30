---
name: bpv
description: A printed corporate identity manual as a working product
colors:
  workspace: "#f4f7f8"
  surface: "#ffffff"
  ink: "#102f38"
  muted: "#50646b"
  line: "#dce4e7"
  field: "#778a91"
  hover: "#eaf0f2"
  accent: "#f45232"
  success: "#196746"
  warning: "#895000"
  danger: "#b42318"
typography:
  family: "Source Sans 3 Variable"
rounded:
  control: "8px"
  sheet: "12px"
---

# Design

Tokens live in `src/styles.css`. Light and dark follow the device setting (client decision). There is no switch.

## World
A printed identity manual: cool near-white sheets, navy ink, hairline divisions, hierarchy by size and weight. No gradients, glass or decorative shadows.

## Colour
- Orange is for the logo mark, text selection and the caret. Never behind white text (fails AA).
- On a card page the only large colour is the organisation's own. `inkOn()` in `src/lib/color.ts` picks the text colour and guarantees 4.5:1.
- Success, warning and danger appear only as status, always with an icon or words.

- Dark: same navy family, deep navy sheets and near-white ink. Filled buttons invert (light fill, navy text). Printed cards, QR codes and logo plates stay white, a printed object does not change with the screen.
- Never pair `text-white` with a token background: use `on-action` or `surface`, both flip.

## Type
Source Sans 3, self-hosted. 30 px page titles and names (24 px over 28 characters), 18 px values, 16 px body, 14 px labels. Names and addresses wrap, they are never truncated. Emails break before `@`.

## Signature
The card page header keeps the 85:55 proportion of a printed card and grows with long content. The same card is the object printed from the print page.

## Components
- **Actions:** equal outlined buttons, 68 px, then one filled full-width save button, 52 px.
- **Rows:** icon, 14 px label above an 18 px value, hairline between rows, whole row is the link.
- **Panel:** navy sidebar, one table of people, two-line cells aligned to the first line. Below 768 px rows stack.
- **Notes:** tinted box with a leading icon. No side stripes.
- shadcn/ui in `src/panel/ui`, Lucide icons, WhatsApp mark from Simple Icons.
- Touch targets are at least 44 px. Missing data leaves no gap.

## Logo
`src/brand.tsx`, `static/logo.svg`, `static/logo-white.svg`; icon `static/favicon.svg`. Raster files `static/apple-touch-icon.png` and `static/og.png` are rendered from these SVGs. Drawn with GPT-6.3 Astra, combined at the client's request.
