# Testing the Company Paid workflow

## Commands

```powershell
npm test
npm --prefix backend run test:ui
npm run build
```

API tests use isolated temporary MongoDB replica sets and synthetic accounts. The browser suite seeds an empty temporary database and runs the existing frontend with a real headless browser. On this Windows host it discovers Edge; BROWSER_PATH can select another installed browser. No production records, live purchases, bank transfers or refunds are created by the tests.

## Coverage

- [notifications.test.js](../backend/test/notifications.test.js): per-user unread counts for all four roles, owner-only and idempotent marking as read, authentication, counts beyond the list limit, and real request/approval notifications. Browser checks verify badge changes from 2 to 1 to hidden, refresh on focus, grey creation actions, cost-center details and Admin Reports removal.

- [finance-ownership.test.js](../backend/test/finance-ownership.test.js): simultaneous claims, idempotent claiming, role restrictions, non-owner denial across approval/booking/payment/refund/expense routes, Admin reassignment and stale-owner conflicts, inactive targets, preservation of balances and paid metadata, audit rollback, historical/closed records and reassignment racing a booking. The browser workflow claims before approval and verifies Admin reassignment transfers booking controls between two Finance users.

- [upcoming-travel.test.js](../backend/test/upcoming-travel.test.js): upcoming trips for every role, employee/team access boundaries, full approval requirements, exclusion of past/pending/rejected/cancelled/historical trips, chronological order, five-trip limit, today's departures and empty results. Browser checks confirm the upcoming-travel panel for all roles and removal of the Manager checklist and team-travel help section.

- [workflow.test.js](../backend/test/workflow.test.js): authentication/role boundaries, account setup, Company-only request default, refusal of Employee billing, Manager assignment and cost-center authorization, policy/date validation, concurrent Finance approval/reservation, unapproved/inactive-employee booking denial, Finance flight/hotel booking, partial queue, required confirmation documents, employee read-only ownership/downloads, payment verification, company-funded food/transport/advance-reference evidence, budget limits, linked-cost deduplication, dashboard/report totals, retired settlement HTTP 410 and unchanged balances, audit rollback and invalid-form no-write checks.
- [payment-workflows.test.js](../backend/test/payment-workflows.test.js): multiple outbound/return flight records, expected segments, hotel coverage, duplicate/overlap/policy limits, actual prices above/below estimates, incremental reservations and savings, insufficient-funds/audit rollback, concurrent booking updates/shared-budget safety, paid/unpaid cancellations, refund metadata, retained-cost reporting without budget release, payment audit rollback and concurrent expense approvals within the reservation.
- [combined-booking.test.js](../backend/test/combined-booking.test.js): policy-assigned request flight class, same-day hotel stays and queue completion, hotel date/overlap/policy checks, booking/payment saved together with ticket photo and receipt, private downloads, extra reservation once, payment/date validation, completion of existing unpaid records through edit, immutable payment metadata, idempotent saves and payment audit failure rollback.
- [booking-proposals.test.js](../backend/test/booking-proposals.test.js): regression tests for retiring the old workflow. Old endpoints return 410, legacy trip/booking mutations are blocked, archives are role-restricted/GET-only, and original Employee Paid trips, bookings, paid claims, proposal decisions and cost-center balances remain byte-for-byte unchanged.
- [form-validation.test.js](../backend/test/form-validation.test.js): required/dynamic/hidden fields, allowed choices, text/email/password lengths and formats, scalar types, malformed amounts, date ranges, IDs/duplicates, file limits/type matching and password-safe normalization.
- [db.test.js](../backend/test/db.test.js): URI validation, bounded connection attempts, DNS retries and safe error handling.
- [browser-smoke.cjs](../backend/test/browser-smoke.cjs): company-only request form and validation; no employee payment selector/proposal/reimbursement menu; edit and Manager/Finance approval; Finance queue, flight/hotel documents and actual payment recording; read-only employee confirmations/downloads; retired bookmark redirect; company-funded actual expenses; reports/audit and absence of budget settlement controls and mobile history without horizontal overflow. It checks uncaught browser exceptions and API HTTP 5xx responses.

## Form validation retained

The shared React form validates required fields, dropdown membership, text lengths, airport codes, calendar dates/time ranges, amounts and file types/sizes, with accessible inline errors and correction without losing valid input. Company travel forms restrict estimates/classes to the assigned policy. Actual booking prices are not capped by employee estimates; server policy and available department funds still apply. The browser smoke test submits a flight above estimate and a hotel below estimate, and verifies that only the extra reservation is deducted, not payment amounts again. Refund references/dates and Other company payment descriptions are conditionally required. The server enforces these rules independently of the UI.

## Read-only live inventory

```powershell
node backend/scripts/inspect-legacy.js
```

This uses the configured database only for grouped counts, with autoIndex/autoCreate disabled. It never rewrites legacy trips, reimbursement/payment records or reservations. The actual test suites use temporary databases, not this configured database.
