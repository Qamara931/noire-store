# NOIRÉ — Bilingual e-commerce portfolio project

A Vite + vanilla JavaScript + Supabase starter for a premium fashion storefront. Arabic/RTL and English/LTR are supported.

## Included now

- Responsive storefront, category filters, search, product detail modal
- Cart quantity changes, remove items, cart persistence in localStorage
- Arabic/English UI switch
- Supabase product catalogue integration
- Guest order RPC that calculates totals from database prices, validates input and stock, and stores order line snapshots
- SQL schema with RLS and no direct anonymous access to orders
- Demo catalogue fallback when Supabase is not configured

## Requirements

- Node.js 22.12+ recommended (Vite 8 requires a current supported Node release)
- A Supabase project

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

For Windows PowerShell, copy the file with:

```powershell
Copy-Item .env.example .env
```

The site runs in demo-preview mode until `.env` contains the Supabase project URL and publishable/anon key.

## Connect Supabase

1. Create a **new Supabase project** for NOIRÉ.
2. Open SQL Editor and run `supabase/schema.sql`.
3. In Project Settings / API, copy the Project URL and the publishable key (or legacy anon key).
4. Put them in `.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Restart the Vite dev server.
6. Confirm the products load from `public.products`.

**Never use `service_role` or a secret API key in Vite environment variables.** Every `VITE_*` value is exposed to the browser.

## Order flow limitations — read before launch

This starter creates an order with `payment_status = unpaid`. It does **not** process a payment. Do not advertise card payments or mark orders paid until a real payment provider is integrated using a server-side/Edge Function flow and verified webhooks.

The current RPC:
- derives product prices from the database, not the browser
- validates quantities, active products, stock, input lengths, and currency consistency
- decrements stock transactionally
- uses an idempotency key for retries

Before a public launch, add:
- server-side rate limiting / abuse controls (for example via an Edge Function)
- CAPTCHA or bot protection appropriate to the market
- email verification / order confirmation delivery
- an admin-only order dashboard using authenticated staff accounts and strict policies
- a real payment provider available in the merchant's country and currency
- provider webhook signature verification, payment reconciliation and refund handling
- privacy policy, terms, shipping/returns policy, tax configuration, cookie/analytics review
- inventory policy and delivery-cost calculation
- accessibility and security review

Guest checkout stores personal data. Limit access, set retention/deletion policies, and comply with the applicable privacy laws before accepting real customers.

## Build and preview

```bash
npm run build
npm run preview
```

Deploy the generated `dist/` folder to Netlify. For Netlify build settings:
- Build command: `npm run build`
- Publish directory: `dist`
- Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`

## Tests

```bash
npm test
```

The included unit tests cover cart arithmetic and locale formatting helpers only; they do not prove that Supabase policies, SQL transactions, payment processing, or production hosting are correct. Run integration tests against a separate Supabase staging project before launch.

## Important demo status

Product photos, prices, inventory, brand copy and product names are sample portfolio content. Verify rights to images and replace them with licensed assets before a commercial launch.
