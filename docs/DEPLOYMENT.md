# Deploy TravelFlow

Deploy the React frontend on Vercel, the Express API on Render, and MongoDB on Atlas. Local build and test results do not establish that external credentials or hosting have been configured.

## MongoDB Atlas

Create an application database user with access to the TravelFlow database. Configure Atlas network access for the backend host, and set the database-specific MONGO_URI in Render's private environment. Use a replica-set or sharded deployment supporting transactions. Do not use a standalone MongoDB process for the financial workflow.

See [MongoDB transactions](https://www.mongodb.com/docs/manual/core/transactions/).

## Render API

Use the repository's render.yaml Blueprint, or create a Node web service with:

| Setting | Value |
| --- | --- |
| Root directory | backend |
| Build command | npm ci --omit=dev |
| Start command | npm start |
| Health check | /api/health |
| Node | 22.12 or later; Node 24 was tested |
| NODE_ENV | production |

Configure MONGO_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, FRONTEND_URL, SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM as private environment values. Use a long random JWT secret and a strong initial Admin password. The initial Admin must change the password on first sign-in.

FRONTEND_URL must list the exact Vercel production origin and any explicitly allowed preview origins. Avoid a wildcard. The API trusts one reverse proxy in production, matching this single-service setup.

Set UPLOAD_DIR=/var/data/travelflow and attach a persistent disk at /var/data. Only files stored under the disk mount survive restarts and redeployments. The included disk configuration uses one service instance; maintain backups of both Atlas data and uploaded documents.

The Blueprint includes a paid service/disk configuration. Review plan and billing in your own Render account before creating the service. No hosting resources are provisioned by adding this file.

See [Render persistent disks](https://render.com/docs/disks) and [Render Blueprint configuration](https://render.com/docs/blueprint-spec).

## Vercel frontend

Import the same repository as a Vite project with root directory frontend, build command npm run build, and output directory dist.

Set VITE_API_BASE_URL to https://your-backend-host/api. This is a public build-time value. Redeploy the frontend whenever it changes.

The included frontend/vercel.json routes SPA deep links to index.html. Test a direct reload of /requests and /profile after deployment.

See [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite).

## SMTP password recovery

Use a transactional SMTP account and a verified sender. Supply its host, port, TLS mode, credentials, and SMTP_FROM on the backend. Production startup requires SMTP_HOST and SMTP_FROM.

Test delivery from the deployed backend to an account you control. Reset links use the first origin in FRONTEND_URL. Confirm that the link reaches /reset-password on that frontend. Reset tokens expire after 15 minutes and are consumed once.

Keep ALLOW_DEV_RESET_TOKEN=false in every deployed environment.

## Production acceptance

Before opening the application to employees:

1. Verify /api/health returns HTTP 200 after database initialization.
2. Login as the primary Admin, change the initial password, and create a Manager, Employee, and Finance account.
3. Configure an active policy and authorized cost center with budget.
4. Run request → assigned Manager → Finance budget reservation → Finance flight/hotel bookings and confirmations → verified company payment → employee read-only ticket download → final company budget reconciliation.
5. Verify that a repeated Finance approval/payment cannot change money twice.
6. Check private document access from the owner and an unrelated Employee.
7. Test SMTP reset delivery, deep links, CORS, and mobile navigation.
8. Exercise reconciliation on an ended trip with all expenses reviewed.
9. Confirm persistent document storage and restore procedures.

No live Atlas, SMTP, Vercel, or Render deployment was performed as part of repository implementation.
