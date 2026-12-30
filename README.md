# TravelFlow Corporate Travel Management System

TravelFlow manages employee travel requests, Manager and Finance approvals, INR budget reservations, externally purchased booking records, actual company-funded expenses, verified company payments and cancellation refunds.

The existing Express controllers, model names, routes, billing values, and MongoDB collections are retained. The React application uses Vite, React Router, Axios, Lucide, and plain CSS.

## Requirements

- Node.js 22.12 or later; validation was run with Node.js 24.19.
- MongoDB Atlas or a MongoDB replica set. Financial operations require transactions; a standalone MongoDB server is insufficient.
- SMTP credentials for password-reset delivery in production.
- A persistent upload directory in production.

## Install and configure

Run these commands from the repository root:

```powershell
npm --prefix backend ci
npm --prefix frontend ci

if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (-not (Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
```

Set these backend values in your private environment:

| Variable | Purpose |
| --- | --- |
| MONGO_URI | Atlas connection string or replica-set URI, including the database name |
| JWT_SECRET | At least 32 cryptographically random characters |
| ADMIN_EMAIL | Primary Admin email, used on first initialization |
| ADMIN_PASSWORD | Strong initial Admin password, used on first initialization |
| PORT | API port; default 3001 |
| FRONTEND_URL | Comma-separated exact frontend origins, such as http://localhost:5173 |
| NODE_ENV | development locally; production when deployed |
| SMTP_HOST, SMTP_PORT, SMTP_SECURE | Reset-email server, port, and TLS configuration |
| SMTP_USER, SMTP_PASSWORD, SMTP_FROM | SMTP credentials and sender |
| UPLOAD_DIR | Absolute persistent upload directory; defaults to backend/uploads |
| ALLOW_DEV_RESET_TOKEN | Optional explicit development-only reset-token response; defaults to false |

Set frontend VITE_API_BASE_URL to http://localhost:3001/api locally, or to your deployed backend URL ending in /api. Frontend environment values are public: never put secrets there.

Start the two development servers in separate terminals:

```powershell
npm run dev:backend
npm run dev:frontend
```

Open http://localhost:5173. The backend initializes the primary Admin after database connection and index initialization succeed. On first login, a newly initialized Admin must change the initial password.

If startup reports a database connection failure, follow the specific diagnostic in the terminal. Temporary DNS/network failures are retried up to three times. For Atlas, confirm that the cluster is available and your current public IP is allowed under Network Access; verify the database user's credentials and URL-encode password characters in MONGO_URI. For local MongoDB, start the configured replica set. Restart nodemon with `rs` after changing the private environment or network settings. The server always loads `backend/.env`, including when launched as `node backend/server.js` from the repository root.

The Admin creates all Employee, Manager, and Finance accounts. There is no public registration. When Admin leaves a new account's password blank, the response displays a generated temporary password once. Share it securely; the owner must change it before accessing the workspace.

<<<<<<< HEAD
=======
## Supabase document uploads

New booking confirmations (flight tickets / hotel receipts) and payment receipts use a private Supabase Storage bucket. PDFs, JPG, PNG and WEBP remain limited to 5 MB each. Other existing document routes use the same storage adapter; this does not add any upload screens. Downloads still pass through the authenticated API and its existing document ownership checks. No storage secret or public bucket URL is sent to the browser.

1. Set `SUPABASE_URL` to your Supabase project URL in the backend environment.
2. Set `SUPABASE_SECRET_KEY` to the server secret key (or use `SUPABASE_SERVICE_ROLE_KEY` for a legacy service-role JWT). Never put these in frontend variables.
3. Set `UPLOAD_STORAGE=supabase` and `SUPABASE_STORAGE_BUCKET=booking-documents`.
4. Run `npm --prefix backend run storage:setup`. This creates the private bucket with MIME/size restrictions if missing, or verifies an existing bucket is private. It never makes a public bucket private automatically.
5. Add the same variables in Render and restart/redeploy the backend. The frontend needs no Supabase credentials or changes.

New object names start with `sb-`; existing local document paths still download from `UPLOAD_DIR`. Keep the old upload directory/disk for those records. Existing files are not migrated or deleted. Database validation failures trigger cleanup of newly uploaded objects; existing receipts remain intact. Supabase outages return an error instead of silently saving to ephemeral local disk. Tests use isolated local storage by default; `UPLOAD_STORAGE=local` is also available for development only.

See [Supabase API keys](https://supabase.com/docs/guides/api/api-keys) and [private downloads](https://supabase.com/docs/guides/storage/serving/downloads).

>>>>>>> 0ff9c8a (updated)
## Safe demo environment

For a disposable demo without an Atlas connection, set a strong DEMO_PASSWORD in the backend's private environment, then run:

```powershell
npm --prefix backend run demo
npm run dev:frontend
```

The demo starts a temporary replica set and API at http://localhost:3001. It never connects to the configured MONGO_URI. The first run may download the MongoDB development binary. Stop it with Ctrl+C; its database is disposable.

For persistent sample data, point MONGO_URI to an **empty** database ending in _demo and run:

```powershell
npm --prefix backend run seed:demo
```

The seed refuses production and nonempty databases. It never drops existing records.

| Accounts | Emails | Password source |
| --- | --- | --- |
| 1 Admin | admin@demo.example | ADMIN_PASSWORD, falling back to DEMO_PASSWORD |
| 3 Managers | manager1@demo.example through manager3@demo.example | DEMO_PASSWORD |
| 10 Employees | employee1@demo.example through employee10@demo.example | DEMO_PASSWORD |
| 5 Finance users | finance1@demo.example through finance5@demo.example | DEMO_PASSWORD |

The sample contains 3 policies, 3 cost centers, 20 travel requests, 8 bookings, 8 approved expenses, no reimbursement claims, documents, and budget history. Demo credentials are supplied through the environment and are never printed.

## Workflow

TravelFlow now uses Company Paid travel only. Employees never book or pay using personal funds.

1. Admin configures users, existing departments, assigned Managers, policy tiers and cost-center access.
2. Employee creates a company-funded request. Identity, assigned Manager and tier come from the authenticated profile; duration and estimate are calculated by the backend.
3. The assigned Manager approves or rejects with remarks.
4. A Finance user claims the request, then approves the budget and reserves the estimate exactly once. Only the owner manages its approval, bookings, payments and expenses; other Finance users have read-only access. Admin can reassign responsibility to an active Finance user without changing financial records.
5. Finance records externally arranged flight/hotel bookings, ticket PDF/photo, completed payment reference/date and optional payment receipt in one save. No separate payment step is needed. Actual prices may be higher or lower than employee estimates, within policy limits. If more funds are needed, only the extra amount is reserved from available Department Cost Center funds; the employee estimate remains unchanged. Corporate Card, Central Billing or another documented authorized company arrangement is used.
6. Employees view and download their own tickets and hotel confirmations but cannot change bookings or payments.
7. Finance records and verifies actual company-funded food, transport and other receipted costs. An expense funded by a company advance/prepaid arrangement references that arrangement; no employee claim or advance-issuance accounting is introduced.
Travel-budget reconciliation is removed. There is no trip-closing or unused-budget release action. Existing balances and historical settlement records remain unchanged; no automatic release is introduced.

Hotels support both same-day/day-use and overnight stays. Flight class is assigned automatically from the employee policy, without a request-form input. Flight segments are recorded separately; `flightSegmentsExpected` supports a partial or return-flight booking queue. All amounts remain INR; no reservation-provider API or payment gateway is introduced.

### Historical data

Existing Employee Paid requests, bookings, proposals, reimbursements, payment references and budget reservations are not converted or deleted. Historical requests/bookings are read-only. Old proposal/reimbursement endpoints return HTTP 410; Admin and Finance can inspect archived records through `/api/archive/*` and historical payment records. Legacy liabilities remain reserved until a separately authorized accounting migration resolves them; this update never releases them automatically.

Read [migration and architecture notes](./docs/IMPLEMENTATION.md), [API reference](./docs/API.md), and [test coverage](./docs/TESTING.md). A read-only database inventory is available with `node backend/scripts/inspect-legacy.js`.

## Validate

```powershell
npm test
npm --prefix backend run test:ui
npm run build
```

The API suite uses an isolated temporary MongoDB replica set. Browser checks also use isolated data and a real headless browser. On this Windows environment the browser test discovers Edge; elsewhere set BROWSER_PATH or install a Playwright Chromium binary with npx playwright install chromium from the backend directory.

See [API documentation](docs/API.md), [architecture and decisions](docs/IMPLEMENTATION.md), [validation coverage](docs/TESTING.md), and [deployment instructions](docs/DEPLOYMENT.md).

## Existing data

No collections are dropped, renamed, or migrated destructively. Historical booking fields and payment labels remain readable. New bookings use actual payment instruments and independent payment status. Existing unpaid Company bookings can be completed through the booking form; legacy flight records need actual flight details when edited. Historical Company and Employee billing values remain readable; all new requests and active controls are Company Paid only. New fields are additive. Legacy cost centers with no department or explicit employee mapping require Admin authorization before use.

User deletion is disabled in favor of deactivation to preserve travel, financial, and audit references. Changing an employee's manager reroutes unreviewed requests. Manager access to records and reports follows current employee assignments; historical review names remain on approved requests.

## Travel request setup

If Create Travel Request displays Travel setup required, sign in as Admin and create or activate a policy matching the employee's assigned tier under Travel Policies. Enter your company's approved flight class, flight maximum, hotel nightly limit, and food daily limit.

Policies apply only to their assigned tier: an active Tier 3 policy does not cover a Tier 1 employee. The Travel Policies page lists missing tiers, and Create policy selects the first missing tier. Already configured tiers can be edited or activated on their existing cards.

Under Cost Centers, create or activate a cost center, authorize the employee's department or account, and allocate the approved budget. Ensure the employee has an active reporting manager in User Management.

The employee can enter trip details while setup is pending, then select Check setup again after Admin finishes. The form preserves those entries and enables submission when the prerequisites are available. Financial limits are never generated automatically for an unconfigured company database.
