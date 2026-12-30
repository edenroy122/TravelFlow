# TravelFlow API reference

Base URL: http://localhost:3001/api in development. JSON responses use message for human-readable feedback. Legacy route names and response keys are retained.

## Authentication and conventions

Send Authorization: Bearer <token> for protected endpoints. Login identity comes from JWT verification and the active database account; supplied user IDs and role fields do not grant permission.

Roles: A = Admin, E = Employee, M = Manager, F = Finance. “Authenticated” includes all four roles unless ownership checks further restrict a record. New temporary-password accounts may only access profile, password change, and logout until the password is changed.

JSON requests use Content-Type: application/json. Booking/receipt writes also accept multipart/form-data. Upload field names are confirmationDocument and receipt. Only PDF, JPEG, PNG, and WebP signatures/extensions are accepted, up to 5 MB. Upload bodies contain scalar fields; do not supply filesystem paths.

IDs are MongoDB ObjectId strings. Date input uses YYYY-MM-DD. Amounts are non-negative INR values with at most two decimal places and a maximum of 1,000,000,000,000; booking and actual company expense amounts must be positive. JSON amount fields should be numbers. Multipart amounts are numeric strings.

Success is HTTP 200, or HTTP 201 on creation. Validation returns 400; invalid/expired/inactive authentication returns 401; insufficient role/ownership returns 403; missing records return 404; duplicate/conflicting state returns 409 where applicable. Authentication throttling returns 429. Unexpected failures return a safe 500 message; health returns 503 if the database is unavailable. Some retained legacy review/cancellation conflicts return 400.

## Authentication endpoints

| Method | Path | Access | Body and result |
| --- | --- | --- | --- |
| POST | /auth/login | Public | email, password → token and sanitized user |
| POST | /auth/logout | Authenticated | No body; revokes existing sessions for this user |
| GET | /auth/me | Authenticated | user profile |
| POST | /auth/change-password | Authenticated | oldPassword, newPassword → refreshed token; store it in place of the old token |
| POST | /auth/forgot-password | Public | email → generic acknowledgement; SMTP delivers an expiring reset link |
| POST | /auth/reset-password | Public | token, newPassword → consumes token and revokes sessions |
| GET | /health | Public | status and service; ready only when connected |

Passwords need at least 8 characters, including a letter, number, and special character, and at most 72 UTF-8 bytes. Password/reset hashes are excluded from normal reads. Forgot-password responses expose raw resetToken only in test mode or when explicitly allowed in development. Public registration is unavailable.

Login example:

```json
{
  "email": "employee@example.org",
  "password": "<your password>"
}
```

## Users

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | /user/createUser | A | Create Employee, Manager, or Finance account |
| GET | /user/getAllUser | A | users, count; user is retained as a legacy array alias |
| GET | /user/getUser/:id | A | One sanitized user |
| PATCH | /user/updateuser/:id | A | Update account fields |
| PATCH | /user/deactivate/:id | A | Set status or toggle it when absent |
| PATCH | /user/status/:id | A | Same status behavior |
| PATCH | /user/deleteUser/:id | A | Retained route; deletion is refused in favor of deactivation |
| GET | /user/managers | Authenticated | Active managers |
| GET | /user/my-manager | Authenticated | Assigned reportingManager |
| GET | /user/profile | Authenticated | Sanitized profile |

Create fields: name, email, department, role (defaults to Employee), policyTier (defaults to Tier 3), reportingManager for Employees, optional status, optional password. A generated password is returned once as temporaryPassword when password is omitted; mustChangePassword is then true.

Update fields: name, email, role, department, policyTier, reportingManager, status. Employees must retain a valid active Manager. Manager/Finance/Admin reportingManager is null. Admin creation/promotion/demotion/deactivation is blocked. Managers with direct reports must have those reports reassigned before deactivation or a role change.

Departments: IT, HR, Finance, Sales, Marketing, Operations, Accounts, Other. Tiers: Tier 1, Tier 2, Tier 3. Status: Active, Inactive.

## Travel policies

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | /travelPolicy/create | A | Create a unique tier policy |
| GET | /travelPolicy | A, M, F | policies |
| GET | /travelPolicy/my | Authenticated | policy for the account's own tier |
| GET | /travelPolicy/:id | A, M, F | Individual policy |
| PUT | /travelPolicy/:id | A | Update limits or flight class |
| PATCH | /travelPolicy/:id/status | A | status = Active or Inactive |

Create fields: tier, flightClass, maxFlightAmount, maxHotelPerNight, maxFoodPerDay. Update allows flightClass and the three numeric limits. Flight classes are Economy, Premium Economy, Business. Policies contain no currency field.

The /travelPolicy/my lookup returns HTTP 404 with code POLICY_NOT_CONFIGURED and the assigned tier when no policy exists. An inactive policy returns HTTP 409 with code POLICY_INACTIVE and the tier. The travel form treats these as setup requirements, preserves entered details when checking again, and keeps submission disabled until an active policy, authorized cost center, and reporting manager are available.

## Cost centers

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | /costCenter/createCostCenter | A | Create center and initial allocation history |
| GET | /costCenter/getallCostCenter | A, F | costCenters with budgets and history |
| GET | /costCenter/authorized | Authenticated | Active centers authorized through the user's employee/department mapping |
| GET | /costCenter/getCostCenter/:id | A, F | Individual center |
| GET | /costCenter/:id/history | A, F | Budgets and reverse chronological budgetHistory |
| PATCH | /costCenter/updateCostCenter/:id | A | code, name, department, authorizedEmployees, status |
| PATCH | /costCenter/updateCostCenterBudget/:id | A | type, amount, reason |

Create fields: code, name, totalBudget, status, department and/or authorizedEmployees. availableBudget initializes from totalBudget. Department accepts the normal departments plus All, which requires a nonempty explicit employee list. When an employee list exists, it controls access; otherwise the specific department controls access.

Budget update type is Increase or Decrease. Amount must be positive. A decrease cannot consume reserved/settled funds or make either budget negative.

```json
{
  "type": "Increase",
  "amount": 25000,
  "reason": "Approved additional client travel allocation"
}
```

## Travel requests — Company Paid only

All paths use the existing `/api` prefix and JWT authorization. E = Employee, M = Manager, F = Finance, A = Admin.

| Method | Path | Access |
| --- | --- | --- |
| POST | /travelRequest/create/:manager_id/:costCenter_id | E |
| GET | /travelRequest/all | A |
| GET | /travelRequest/my | E |
| GET | /travelRequest/team | M, current assignments only |
| GET | /travelRequest/finance/pending | F, Company Paid only |
| GET | /travelRequest/finance/all | F, Manager-approved requests including read-only history |
| GET | /travelRequest/:id | A, owner E, assigned M, eligible F |
| PUT | /travelRequest/:id | Owner E, Company Paid and completely unreviewed |
| PATCH | /travelRequest/:id/cancel | Owner E, Company Paid and completely unreviewed |
| PATCH | /travelRequest/:id/review | Assigned M or F after Manager approval |
| PATCH | /travelRequest/:id/reconcile | Retired: authenticated Finance receives HTTP 410; no writes |

Request body: travelType (Domestic/International), travelCategory, distinct three-letter source/destination codes, startDate/endDate (YYYY-MM-DD), purpose (displayed as Trip Title/Purpose), flightEstimate, hotelNightlyRate, dailyPerDiem, optional projectCode/flightSeatPreference/preferredFlightTime/preferredHotelChain. `flightSegmentsExpected` is an integer from 1–20 when airfare is estimated, default 1. The flight estimate covers all segments together. Zero airfare uses zero expected flights. Flight class is assigned from the employee policy when omitted; it is no longer a request-form input. Existing saved classes remain unchanged. A same-day trip with a hotel estimate reserves one day-use unit. Day-use costs use the existing hotel policy limit per unit; overnight stays use the number of nights.

New requests require travelCategory: Client Meeting, Project Work, Training, Conference, Internal Meeting or Other. Flight seat choices are Window, Aisle, Middle and No preference. Preferred flight time choices are Early Morning, Morning, Afternoon, Evening, Night and No preference. The create/edit form uses dropdowns for both preferences. Existing free-text flight times can be retained unchanged on old requests; arbitrary new values are rejected. Old records without a category are displayed as Not specified, not backfilled.

All user-facing cost-center labels are Department Cost Center / Department Cost Centers. The existing `costCenter` field, collection names and API paths remain unchanged for compatibility.

Omit `billingType`; the server defaults it to Company. Employee billing is rejected. Identity, tier, Manager assignment, statuses and reserved amount cannot be overridden by the client. The create route's Manager must match the authenticated employee's assignment, and the cost center must authorize that employee. Assigned policy and available budget are validated.

Review: `{ "action": "Approve", "remarks": "Verified" }`; Reject requires remarks. Finance cannot approve before the assigned Manager or approve twice. Approval and reservation history commit together in a transaction. Historic Employee Paid requests cannot be edited, reviewed, converted or settled through these endpoints.

## Company bookings

| Method | Path | Access |
| --- | --- | --- |
| POST | /booking/create | F |
| GET | /booking/all | A, F |
| GET | /booking/my | E, own requests only (including labeled history) |
| GET | /booking/finance/queue | F |
| GET | /booking/:id | Authorized A/F, owner E, assigned M |
| PUT | /booking/:id | F, open Company Paid request |
| PATCH | /booking/:id/cancel | F |
| PATCH | /booking/:id/payment | F |
| PATCH | /booking/:id/cancellation-reconcile | F |

Create/update uses multipart/form-data. Required common fields: travelRequest, bookingType (Flight/Hotel), provider, bookingReference (PNR or hotel confirmation number), positive bookingAmount, paymentMethod. `bookingDate` defaults to now and an explicit date uses YYYY-MM-DD. The server sets bookedBy from JWT and verifies that the employee exists and is active. Payment instruments are Corporate Card, Central Billing or Other; Other requires paymentArrangement describing the authorized company arrangement. Never send card numbers, CVV or financial credentials.

Flight: flightNumber, permitted flightClass, departureDate/arrivalDate as ordered ISO timestamps with timezone, and a required ticket PDF or photo in confirmationDocument (PDF/JPEG/PNG/WebP, max 5MB). Optional source/destination default to the approved route; outbound and return segments must use that route. Multiple flight records are allowed within the aggregate airfare policy cap; the employee estimate is not a cap on actual prices.

Hotel: checkInDate/checkOutDate within the approved trip; checkout may equal check-in for a same-day/day-use stay, but cannot precede it; confirmationDocument is required (supported PDF/image). Optional location and remarks may be recorded.

All three request approval states must be Approved. The request must be Company Paid and not reconciled. Current policy, class, dates, hotel nightly policy allowance and category policy totals are checked. Actual amounts can be higher or lower than employee estimates. Finance create/update reserves only any additional funds required, keeping forecasts for unbooked flights/hotel nights and food. The original estimate is unchanged. Insufficient available Department Cost Center funds reject the entire transaction. Responses include additionalReservedAmount (zero when no increase is needed). Lower actual costs do not automatically release reserved funds. Duplicate references, identical flight details and overlapping hotel stays are rejected. Creation is Confirmed; supplying complete payment details also records Paid in the same transaction. Employee/Admin writes are denied. Historical Employee Paid bookings are immutable even for Finance.

The Finance queue reports missingBookings, flightCount, expectedFlights, hotelNights, pendingConfirmations and pendingPayments. Flight-only, hotel-only and partial bookings are supported. Requests leave the queue when the required bookings, confirmations and payment verification are complete.

Booking date validation: use a real YYYY-MM-DD calendar date, not a future date. The booking date cannot be after flight departure, hotel check-in or the recorded payment date. Create and update apply these rules; edits cannot bypass the payment-date check by omitting payment fields. Same-day bookings are allowed.

Combined payment: include paymentDate (YYYY-MM-DD) and paymentReference in booking create/update, plus optional paymentReceipt (PDF/JPEG/PNG/WebP, max 5MB). The form requires both payment fields and saves the booking as Paid, with Finance identity and payment audit in the same transaction. Payment dates cannot precede booking or be in the future. Record only completed external payments. Partial/invalid payment details reject the entire save. Paid amounts/methods/reference/date cannot be changed; repeated identical saves do not record payment twice. For older API compatibility only, omitting both payment fields retains Pending behavior and PATCH /booking/:id/payment remains supported. The UI has no separate payment action; existing Pending records are completed through booking edit.

Cancellation: reason plus optional cancellationDocument upload. Status becomes Cancelled; payment and budget are not automatically reversed. Finance reconciliation requires evidence, remarks and retainedAmount. When a Paid booking has a refund, refundDate/refundReference are required. The backend derives the refund and final retained cost. An unpaid cancellation cannot invent a retained charge. Cancellation refund recording does not release reserved Department Cost Center funds; no refund gateway is called.

## Company-funded costs

| Method | Path | Access |
| --- | --- | --- |
| POST | /expense/create | F |
| GET | /expense/all | A, F; Company Paid costs |
| GET | /expense/my | E; read-only own historical evidence |
| GET | /expense/:id | Authorized users |
| PATCH | /expense/:id/approve | F, verify company receipt/cost |
| PATCH | /expense/:id/reject | F, remarks required |

Create multipart fields: travelRequest, expenseCategory (Flight/Hotel/Food/Local Transport/Other), expenseDate, positive amount, description, company paymentMethod, receipt. Flight/Hotel evidence must link to a confirmed booking on the same trip. Linked evidence is not added to booking spending a second time. Food/transport dates must be within the trip; advance hotel payments may precede travel. Food daily limits, duplicate receipts/bookings, category and total commitments are enforced.

Optional fundingType: Direct Company Payment (default), Prepaid Arrangement, Company Advance. Non-direct funding requires fundingReference identifying an externally issued company arrangement. Other paymentMethod requires paymentArrangement. These are actual receipted costs funded by the company, not an instruction to issue money or an employee reimbursement. Advance issuance, outstanding-advance accounting and fund transfers remain outside this first version.

The server records the employee beneficiary and the authenticated Finance recorder. An expense is Submitted until Finance verifies it as Approved or rejects it. Financial changes are serialized on the parent request and audited; historical closed trips remain protected. Employee draft/create/update/submit flows are retired; no employee-payment workflow remains.

## Retired endpoints and historical archive

`/booking/proposals` (including review) and all `/reimbursement/*` endpoints require authentication and return HTTP 410 Gone, regardless of the old action. No old claim is approved, paid, deleted or automatically converted.

Read-only archive endpoints, Admin/Finance only:

- GET /archive/reimbursements
- GET /archive/reimbursements/:id
- GET /archive/proposals
- GET /archive/expenses (historical Employee Paid evidence)

Archive responses include readOnly: true. Archive mutations return 405. The Finance Payment Records page can display archived historical payment records without mutation controls. Existing private documents remain downloadable only by authorized owners/Admin/Finance.

## Dashboards, reports and cost centers

### Finance ownership

- PATCH /travelRequest/:id/claim (Finance): atomically claims an unassigned, Manager-approved Company request that is pending Finance review or fully approved and open. Simultaneous claims have one winner; another claimant receives 409. Repeating your own claim is idempotent. Claiming does not approve or reserve funds.
- PATCH /travelRequest/:id/finance-assignment (Admin): accepts financeUserId, expectedOwner (current owner ID, or an empty string when unassigned), and a required reason. The target must be active Finance. A stale expectedOwner returns 409. Assignment and audit/notification commit together without changing approvals, bookings, payments or budget balances.
- Requests expose financeOwner (name/status when populated), financeClaimedAt and financeAssignedBy. Every Finance user can still view the shared queue, but only the owner may approve/reject, create/update/cancel bookings, record payment/refunds, or record/verify/reject expenses. Other owners receive 403; unassigned requests require claiming first (409).
- Admin can reassign an unavailable owner's work. No automatic reassignment, claim expiry or background migration occurs. Existing open Company requests remain unassigned until claimed or assigned; previously closed and Employee Paid records stay immutable.

Every dashboard response includes upcomingTravel: up to five fully approved Company Paid trips starting today or later (India calendar date), sorted by departure date. Employee results are owner-scoped; Manager results use current assigned employees; Admin and Finance see organization-wide trips. Each entry includes the employee name/department, purpose, route and start/end dates. KPI fields are unchanged.

GET /dashboard returns role-specific real Company Paid records. Admin: users, company requests/approvals, total budget and actual spending. Employee: own requests, pending/approved requests, confirmed bookings and upcoming trips. Manager: current assigned team requests, pending/approved/rejected decisions and upcoming team trips. Finance: pending approvals, requests awaiting bookings, confirmed bookings, actual company spending and available budget.

GET /dashboard/reports (A/F/M) returns travelByStatus, travelByType and, for A/F, company spending by category and costCenterUtilization. Historical personal reimbursements are excluded from active KPIs/reports. Company spending uses verified booking payments net of recorded refunds, plus verified unlinked company costs. Linked invoices do not double count.

Cost center lists also expose reservedTravelBudget (open approved company reservations), actualTravelSpending and releasedUnusedBudget. Available budget remains the real stored balance, including unresolved historical reservations. Reservation/spending are different views and must not be added together as new deductions.

## Budget reservations and audit

Finance approval reserves the estimate once. Higher actual booking costs reserve only the additional funds needed, atomically with booking and audit records; no full-cost double deduction occurs. Travel-budget reconciliation is retired: the former endpoint returns HTTP 410 and cannot close a trip or release funds. No automatic release or replacement settlement is introduced. Stored balances, reservations, historical settlement fields/audits and previously closed-trip locks are preserved.

GET /audit-logs (A) remains paginated. GET /notifications and PATCH /notifications/:id/read remain owner-scoped. GET /files/:folder/:filename uses JWT, ownership checks, private/no-store downloads and validated paths. Uploads use allowed MIME/extension pairs, content signatures and a 5MB limit. No full card credentials, airline-reservation service, external payment gateway or currency conversion is introduced.
