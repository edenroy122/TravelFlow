# Company Paid TravelFlow — architecture and transition

## Audit and scope

The existing React/Vite, Express, Mongoose, JWT, Axios and plain-CSS modules were updated in place. Request approval/reservation, secure uploads, private downloads, cost centers, user/Manager assignment, policy validation, financial transactions, audit and notifications are reused. No framework, dependency, payment gateway or airline API was added.

Before edits, a native-driver read-only inventory of the configured database found one approved Company request, two approved Employee Paid requests, two bookings, one approved expense, one paid historical reimbursement and one approved proposal. No live documents or indexes were written. The repeatable [inventory script](../backend/scripts/inspect-legacy.js) disables autoIndex/autoCreate and prints aggregate counts only, never credentials or employee details.

The old active dependencies included Employee booking creation, personal payment instruments, proposal review/resubmission, reimbursement receipt forms and approval/payment endpoints, dashboards, reports, navigation and demo/test fixtures. Those active branches were removed or replaced with company-only behavior.

## Only active workflow

Employee creates request → assigned Manager approves → Finance approves/reserves estimate → Finance records flight/hotel bookings, ticket PDF/photo and completed payment together → Employee views/downloads read-only booking details.

Finance may also record actual company-funded food, transport and other costs with receipts. Direct company payments, prepaid arrangements and costs funded by an externally issued company advance are labeled distinctly. A funding reference is required for non-direct arrangements. These are actual costs, not advance issuance, unspent-advance accounting or reimbursement claims.

## Historical compatibility

- `billingType` is retained with Company as the default. The legacy Employee enum remains readable; all active create APIs reject Employee billing. No historical trip is silently reclassified.
- Employee Paid trip edits/reviews/settlement and booking/expense mutations are blocked. They remain visible in authorized history with a read-only label.
- Reimbursement, proposal and legacy payment collections, IDs, metadata, attachments, financial audit and reservation history are retained. Old proposal and reimbursement routes return authenticated HTTP 410.
- [Archive routes](../backend/src/routes/archive.route.js) expose GET-only records to Admin and Finance. Historical payment inspection has no approval/payment controls. No automatic write migration, deletion or index replacement is run.
- Legacy reservations remain in the stored available-budget balance. Resolving outstanding historical liabilities requires a separately authorized accounting migration; neither booking writes nor dashboards release or spend them.
- Old client bookmarks to reimbursement pages redirect to read-only bookings. Legacy private documents keep their existing authorization checks.

## Modules

The request form uses Trip Title/Purpose in place of Business Purpose while retaining the existing `purpose` field. New requests require a travel category; older records remain unchanged. Seat and flight-time preferences use validated dropdowns, with a legacy time retained unchanged when editing. User-facing Department Cost Center labels do not rename any database field or API path.

- [Travel requests](../backend/src/controllers/travelRequest.controller.js): preserve endpoints, identity/assignment/authorization validation and three approval states. New requests default Company; only completely unreviewed Company requests can be edited/cancelled. The original estimate is reserved once in the Finance approval transaction.
- [Bookings](../backend/src/controllers/travelBooking.controller.js): Finance-only creation/update/cancellation/payment recording; Company-only open-trip transaction guard; active employee and current policy checks. The form records payment reference/date and confirmation in one save, with an optional payment receipt. Tickets and hotel confirmations accept PDF, JPEG, PNG and WebP. One existing model still stores Flight and Hotel records.
- [Booking rules](../backend/src/utils/bookingRules.js): enforce flight class, route, ordered travel dates, hotel nightly and aggregate category policy caps, and duplicate records. Actual costs may be higher or lower than employee estimates. `flightSegmentsExpected` supports one or more outbound/return bookings; each segment is an individual record and the estimate covers them together.
- [Booking budget](../backend/src/utils/bookingBudget.js): Finance create/update reserves only additional funds required for actual bookings plus remaining travel/food forecasts. It preserves the original employee estimate, checks available department funds, and records reservation/audit history in the booking transaction. Insufficient funds or any later failure roll back the whole change.
- [Company finance calculations](../backend/src/utils/companyFinance.js): shared queue progress, verified company spending and center summaries. Spending is paid booking cost net of refunds plus verified unlinked costs. Linked evidence never duplicates a booking cost.
- [Expenses](../backend/src/controllers/expense.controller.js): only Finance records company-funded actual expenses. Receipt/cost verification is atomic and does not transfer funds. Employees have no mutation endpoint or active expense page.
- [Frontend](../frontend/src/App.jsx): requested role menus, code-only cost-center selector, company-only request form, employee read-only bookings, Finance booking/expense/payment tools, real company-only KPIs and reports. Existing shared validation remains; no personal payment choices or proposal/reimbursement forms remain.

## Financial boundaries

MongoDB transactions serialize on the parent request through `financialVersion`. Finance approval, booking/expense changes, payment/refund verification, audit and relevant notifications commit together. Repeated/concurrent financial operations cannot reserve or record payment twice.

The booking form requires a completed external payment reference/date and marks the booking Paid in the same transaction, including payment audit and Finance identity. Existing unpaid records can be completed using that form. Older API clients can still omit both payment fields to retain Pending behavior, and the legacy payment endpoint remains compatible; no separate payment button is shown. Partial/invalid payment details fail without changing balances or bookings. Paid amounts, methods and payment metadata cannot be altered. Cancellation preserves prior payment state until Finance verifies evidence and refund/retained amounts. Approved linked expense evidence is excluded from spending totals because the booking already accounts for the cost.

Travel-budget reconciliation and its dialog/button are removed. The former Finance endpoint returns HTTP 410 without modifying trips, balances or audit records. There is no replacement automatic settlement or unused-budget release. Stored reservations, historical settlement fields and prior closed-trip locks remain intact. Booking writes still reserve only required increases; payment verification does not deduct funds again.

## Operational notes

The safe demo seeder only operates on an empty `_demo`/`_test` database outside production. New demo trips/bookings/costs are Company Paid, with no personal claims. Its empty-database checks include historical claims/proposals, and it never overwrites an existing database.

Run the checks in [TESTING.md](./TESTING.md). Existing database connection, authentication/password, input validation, upload signature/MIME checks, ownership, audit and notification protections remain in place. Department assignment continues using the existing department choices in user/cost-center administration; no unrelated department framework or model was introduced.

### Day-use hotels and policy-assigned flight class

The travel request form has no flight-class input. New requests default to the assigned policy class on the server; existing saved classes are retained on edit. Finance still records the actual flight class within the approved policy. Hotel check-in and checkout may be the same date. A day-use stay counts as one hotel unit for policy limits, forecasting, and queue progress; overnight stays retain their night count. A same-day trip with a hotel estimate reserves one day-use unit. Reversed dates, out-of-trip stays and overlapping day-use/overnight bookings are rejected. Existing records are not migrated.
