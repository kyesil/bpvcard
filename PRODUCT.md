# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
React 19, Vite, Hono, Drizzle ORM, PostgreSQL, Tailwind CSS, shadcn/ui, Lucide. Deployed on Vercel with Neon. React, Hono, Drizzle, Vercel and Resend were chosen by the client; the UI library and icon set were delegated.

## Users
- **Organisation admins** in Turkish companies and independent professionals. They create and maintain digital business cards for themselves and their staff, mostly at a desk, in short sessions.
- **People receiving a card**, on a phone, standing next to the card's owner or opening a WhatsApp message. They want to call, write, or save the contact and leave.

## Product Purpose
Create digital business cards for a company's people. Each card has a short link and a QR code. Success: the receiver has the contact, photo included, in the phone's address book within seconds.

## Positioning
A card can take its company name, phone, email and website from the organisation, so one change at the organisation updates every card.

## Operating Context
Cards are shared by QR code (screen, badge, print) and by link in WhatsApp. The receiver lands on the card page with no account. Admins work in /panel.

## Capabilities and Constraints
- Organisations have a logo, name and website. Every user starts with a personal organisation, can add more, and can invite others as admins.
- Only organisation admins edit cards. The person on the card receives the link by email.
- Card fields follow Google Contacts.
- A card whose email is outside the organisation's website domain must be verified by code. Unverified cards are not public and are deleted after 30 days.
- Optional permanent note, and optional temporary note with a last visible date.
- Card links are bpv.tr/q/ plus 8 random case-sensitive alphanumeric characters.
- Card pages have their own layout with no site navigation, and are not indexed by search engines.
- The QR badge sits at the bottom of the card page: organisation logo in the centre when present, name and company below.
- Free for now. Paid plans may come later; no prices are decided.

## Brand Commitments
- Name: always lowercase "bpv"; domain bpv.tr. The letters have no published meaning.
- Logo: the "b" with the orange dot, from the domain dot. Navy #102F38 and orange #F45232.
- Reference given by the client for the card page: a live card page of another service (photo, name, role, company logo; a row of email, call and WhatsApp actions; contact rows; save-contact button; QR badge).

## Evidence on Hand
No customers, testimonials, usage numbers or prices exist. None may be invented. Demo cards must use clearly fictional people and companies.

## Product Principles
- The receiver's next action is always within thumb reach.
- The company's identity leads on a card; bpv stays in the background.
- One source of truth: organisation data is entered once.
- Personal data is shown only as widely as the card's owner needs.

## Accessibility & Inclusion
WCAG 2.2 AA. Turkish and English throughout, with full Turkish glyph support.
