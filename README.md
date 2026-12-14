# Mobolaji Threads

A multi-page fashion storefront and bespoke tailoring platform for Mobolaji Threads, based in Ikotun, Lagos, Nigeria.

## Product direction

- Ready-to-wear online shop with product variants and inventory.
- Bespoke tailoring requests, quotations, deposits, production tracking and adjustments.
- Fashion lookbook separate from purchasable products.
- Customer accounts, order history, delivery tracking and notifications.
- Single-administrator management dashboard.
- Paystack for online payments, with server-side payment verification.
- Nigerian Naira (NGN), English language and Africa/Lagos timezone.

## Technology baseline

- Next.js App Router, React and TypeScript.
- MySQL with Prisma ORM.
- Tailwind CSS.
- Paystack integration planned for a later implementation phase.

## Development status

The repository was initially empty. The application foundation is being established in small, reviewable increments. Payment processing, authentication, inventory transactions and production workflows must be implemented and tested before production use.

## Local development

Requirements: Node.js 20.9 or later and npm.

```bash
npm install
cp .env.example .env
npm run dev
```

Configure `DATABASE_URL` before running database migrations. Never commit real credentials or production secrets.
