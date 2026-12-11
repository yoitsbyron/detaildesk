# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary: solo or two-to-three person mobile detailers, often young, who today book through Instagram DMs, texts, missed calls and a notes app. They evaluate DetailDesk on a phone, between jobs, often in a driveway in daylight. Price-sensitive and skeptical of software; they judge a tool by whether it makes them look professional to their own customers.

Secondary: those detailers' customers (car owners), who only see the public booking page (`/book/:slug`) and public estimate page (`/estimate/:token`).

Acquisition: the founder is doing direct outreach (DMs, email) to mobile detailers, so the landing page must convert a cold visitor arriving from a link in a message.

## Product Purpose
A booking page and job tracker for mobile detailers. A detailer's customers pick a service, get an instant price for their vehicle size and condition, and book a real open slot; the detailer gets a text and runs the job from the app. Success: a detailer sets up their booking page and sends the link to their own customers.

## Positioning
Built by a former mobile detailer (Augusta, Maine), cheaper and simpler than Urable, Mobile Tech RX, Housecall Pro, Jobber and PocketSuite. DetailDesk has no customers yet, so it cannot lean on scale or social proof.

## Operating Context
Phones outdoors in sunlight, wet hands, between jobs. Customers reach the booking page from a link the detailer posts on Instagram or texts.

## Capabilities and Constraints
Built: public booking page with instant quote by vehicle size and condition, multi-service booking, condition reports with a car diagram, job timer, job photos, tips, SMS reminders, estimates with public approval links, invoices, clients with CSV import, employees and time off, expenses, inventory, Google Calendar sync, review requests.

Plans (`src/lib/planLimits.js`): Free (5 clients, 10 bookings, 5 estimates; public booking link is Pro-only) and Pro at $29/month. There is no free trial.

Stack: React 18, Vite, Tailwind 3, Supabase, Stripe, Vercel. Booking submits through the `public-booking` edge function; the client quote must match the server total. Don't change booking, quote or Stripe logic during the redesign.

## Brand Commitments
Name: DetailDesk. Voice: a detailer texting another detailer: short, specific, a little dry, names real situations. The founder story is past tense ("I ran a mobile detailing business").

## Evidence on Hand
Real job photos from the founder's former business (Complete Car Care): the founder will supply them; until then leave clearly marked photo slots. No customers, testimonials, reviews or usage numbers exist: never fabricate them, including star rows, "join N detailers" lines or fake names.

## Product Principles
- Every claim on the page matches the code: plan limits, prices, features.
- The detailer's customer-facing booking page is the product's best sales demo.
- Show three things big rather than twelve small; the rest are reasons to stay, not to sign up.
- Readable on a phone in daylight comes before decoration.

## Accessibility & Inclusion
WCAG AA contrast on all text; Lighthouse accessibility 95+ on `/`, `/book/:slug` and `/dashboard`.
