# Payment gateway integration plan

Status: Paystack test-mode implementation committed to `feature/application-foundation`. Live payments remain disabled.

## Current application baseline

The application already has:
- A Paystack adapter at `src/lib/payments/provider.ts`, guarded so it accepts only `PAYSTACK_MODE=test` and an `sk_test_` secret key.
- `Payment` records linked to either a ready-made `Order` or a bespoke `TailoringQuote`.
- NGN monetary values stored in MySQL Decimal fields.
- Manual bank-transfer submission and administrator verification for online orders and tailoring quotations.
- Order inventory reservations and customer/admin in-app notifications.
- Authenticated Paystack initialization endpoints for ready-made orders and accepted tailoring quotations.
- Customer verification endpoint and callback page; webhook receiver at `/api/webhooks/paystack`.
- Shared transactional settlement service, webhook event ledger, and administrator reconciliation notices.

The existing payment-provider factory currently returns `null`. This is intentional and should remain disabled until a provider is selected and test credentials are supplied.

## Gateway assessment

### Paystack — recommended first integration
- Fits the existing `PAYSTACK` payment method and the current Nigeria-first NGN checkout.
- Hosted/redirect checkout can be initialized server-side; secret keys remain server-side.
- The server can verify a transaction reference and validate success, amount and currency before fulfilling an order.
- Signed webhooks support event-driven confirmation. Paystack's current signing-secret format includes a timestamp and HMAC SHA-512 signature over the timestamp plus the raw request body. Validate the timestamp (documented five-minute tolerance) and compare signatures in constant time. During migration, support the legacy `x-paystack-signature` only while the legacy secret remains configured.
- Official references:
  - https://paystack.com/docs/v2/api/
  - https://paystack.com/docs/v2/payments/online/quickstart
  - https://paystack.com/docs/payments/webhooks/

### Flutterwave — viable alternative
- Supports hosted checkout and NGN.
- Requires server-side transaction verification against the locally expected reference, amount and currency.
- Webhooks use a configured `verif-hash` secret hash; verify it before processing, and verify the transaction with Flutterwave's API before granting value.
- Official references:
  - https://developer.flutterwave.com/api/charge/standard
  - https://developer.flutterwave.com/docs/transaction-verification
  - https://developer.flutterwave.com/docs/webhooks/

The final choice should also consider the business's merchant onboarding/approval, settlement arrangements, actual dashboard fees, supported payment methods and account-specific limits. Do not assume published or remembered fees apply to this merchant account.

## Recommended payment lifecycle

1. Customer signs in and chooses an eligible online order or accepted tailoring quotation.
2. Server loads the authoritative outstanding balance from the database. Never accept a client-supplied amount as the charge amount.
3. Server creates a unique, unpredictable local payment reference and a `PENDING` payment record before calling the gateway. Store NGN amounts in naira in the database and convert to integer kobo only at the gateway boundary.
4. Server initializes checkout using the local reference and server-side customer details. Store the gateway reference and return only the hosted authorization URL/access code to the customer.
5. Customer completes or abandons checkout at the gateway. A browser return/callback is only a signal to refresh payment status; it is never proof of payment.
6. Server verifies the transaction directly with the gateway and checks:
   - transaction status is successful;
   - gateway reference matches the local payment record;
   - amount equals the expected payment amount (or exceeds it only if an explicit overpayment policy is approved);
   - currency is exactly NGN;
   - payment belongs to the expected order or tailoring quote and customer.
7. Webhook receiver verifies the provider signature against the raw request bytes, then records the event idempotently. A duplicate webhook must not create a second payment or increment balances twice.
8. The webhook and browser verification paths call the same transactional settlement service. It conditionally transitions a pending payment exactly once, updates the linked order or quote, consumes order reservations when appropriate, starts tailoring production only when the confirmed deposit threshold is reached, and creates customer/admin notifications.
9. If gateway verification succeeds but the linked order/quote is no longer eligible (for example, stock reservation expired or a cancellation is pending), put the transaction into an administrator-review path. Do not silently fulfil, lose the payment record, or attempt an automatic refund.
10. Failed, abandoned and expired attempts remain auditable. Customers can retry with a new reference; old references must never be reused.

## Reliability and security requirements

- Use a cryptographically random reference; never use an order number as the payment reference.
- Add a dedicated webhook-event ledger with a unique `(provider, eventKey)` constraint, raw payload JSON, received/processed timestamps, processing status and error summary. Do not store card PAN, CVV or other sensitive card data.
- Add payment-attempt metadata sufficient for reconciliation (provider, provider transaction id, amount/currency snapshot, initialized/verified timestamps and failure reason).
- Use database transactions and conditional status updates for settlement; only one concurrent callback/webhook may settle a payment.
- Verify gateway transaction data from the provider API even after a valid webhook signature.
- Verify amount in integer minor units (kobo) to avoid floating-point comparisons.
- Rate-limit initialize and status endpoints; require authenticated ownership for customer endpoints.
- Keep gateway secret keys and webhook signing secrets in server environment variables only. Never commit credentials or expose secret keys to browser code.
- Use test-mode credentials and a public HTTPS webhook endpoint before any live-mode activation.
- Add tests for invalid signatures, stale timestamps, wrong amount/currency/reference, duplicate webhooks, concurrent settlement, failed/abandoned attempts, expired stock reservations, cancellation races, partial payments and repeated callback requests.
- Keep manual bank-transfer verification working as a separate payment method.

## Scope to implement after provider selection

1. Extend the payment provider interface with a provider identifier, webhook verification and normalization contract.
2. Add Prisma migration for payment-attempt metadata and idempotent webhook-event ledger.
3. Implement the chosen provider adapter (initialization and server-side verification).
4. Add authenticated initialization/status endpoints for ready-made orders and tailoring quotations.
5. Add a public provider webhook route with raw-body signature verification.
6. Implement one shared settlement service for webhook and callback reconciliation.
7. Add customer checkout/balance-payment UI and administrator reconciliation/review UI.
8. Add automated tests and GitHub Actions checks.
9. Add test/live environment configuration examples without real credentials. Keep live mode disabled by default.

## Implemented test-mode configuration

Set these server environment variables to test the integration:

- `PAYSTACK_MODE=test`
- `PAYSTACK_SECRET_KEY=sk_test_...` (test secret key only; the application rejects live keys)
- `PAYSTACK_WEBHOOK_SIGNING_SECRET=whsec_...` (recommended current signing secret for test mode)
- `NEXT_PUBLIC_SITE_URL=https://your-test-domain.example`

Register `https://your-test-domain.example/api/webhooks/paystack` as the webhook URL in the Paystack test dashboard. If the signing secret is not yet active, the receiver supports the deprecated `x-paystack-signature` header using the test secret key. Prefer `Paystack-Signature` with the `whsec_` secret. Do not deploy the webhook to a public production domain with live credentials.

Customer checkout endpoints:
- `POST /api/orders/:id/paystack`
- `POST /api/tailoring/quotes/:id/paystack`
- `POST /api/payments/verify?reference=...`
- `POST /api/webhooks/paystack`

The checkout amount is calculated from the database; browser-supplied amounts are not trusted. Ready-made order payments reserve inventory for up to 24 hours while checkout is in progress. Tailoring checkout collects the remaining required deposit first, then the remaining quotation balance. Paystack references are generated randomly and each payment attempt is stored before initialization.

If a verified successful transaction cannot safely be applied (for example, an expired stock reservation, pending tailoring cancellation, or amount/currency mismatch), the payment is marked `REQUIRES_REVIEW` and the admin order/tailoring workspace displays a reconciliation warning. The system does not automatically fulfil or refund it.

## Explicitly not authorized yet

- Do not choose a gateway on the merchant's behalf.
- Do not switch to live credentials or enable real-money charges.
- Do not change the existing bank-transfer process.
- Do not auto-refund a successful payment if an order or tailoring request cannot be fulfilled; route it for administrator review.


## Automated payment security tests

The repository now includes isolated automated tests for Paystack webhook signatures. Run them with `npm run test:payments`. The CI workflow runs these tests after TypeScript checking. Coverage includes valid timestamped signatures, raw-body tampering, stale timestamps, malformed headers, multiple v1 signatures during key rotation, missing signing secrets, and legacy HMAC verification restricted to test secret keys. These unit tests do not replace end-to-end test transactions or database settlement tests.


## Automated payment settlement integration tests

- The database migration history is bootstrapped by `prisma/migrations/20261214000000_initial_schema/migration.sql`, generated from the complete current Prisma schema. A fresh MySQL database can now be created from zero without relying on manually pre-existing core tables.
- If an environment already has these tables created outside Prisma Migrate, do not run the baseline blindly over that database; verify schema equivalence and baseline the migration history with Prisma's resolve workflow first.
- GitHub Actions provisions a disposable MySQL 8 service and applies all committed Prisma migrations before running payment integration tests.
- `npm run test:payments` runs isolated webhook-signature security tests without a database.
- `npm run test:payments:integration` exercises the real Prisma settlement service against MySQL: full order settlement and duplicate callback idempotency, partial plus balance payments, simultaneous callbacks for the same order, expired stock reservations, amount mismatch/manual review, tailoring deposit/production start, and pending-cancellation conflicts.
- Settlement transactions use MySQL row locks and READ COMMITTED isolation for each order or tailoring quotation, preventing two distinct payment attempts from overwriting the same running balance.
- Cancellation submission and administrator approval acquire the same tailoring-quote lock, serializing those state changes against payment settlement.
- These automated tests use synthetic provider verification data. They do not contact Paystack or prove a real Paystack sandbox transaction; merchant test credentials are still required for that separate end-to-end check.
