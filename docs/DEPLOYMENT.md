# Deploy TravelFlow: Vercel + Render

The frontend runs on Vercel, the API on Render, and the database on MongoDB Atlas. Existing local data is not automatically transferred to Atlas. These instructions prepare a deployment; they do not create or publish hosting resources.

## Fix an existing Render deployment: Missing script "build"

The Express backend is plain JavaScript and has no compilation/build script. The command `npm install && npm run build` is a frontend-style command and will fail when the Render root is `backend`.

In your existing Render service, open **Settings > Build & Deploy** and save:

- Root directory: `backend`
- Build command: `npm ci --omit=dev`
- Start command: `npm start`
- Health check path: `/api/health`

In **Environment**, set `NODE_VERSION=24` and `NODE_ENV=production`. Node engine ranges are also pinned to `24.x` in both application packages so an unbounded `>=22.12.0` range cannot select Node 26.

Push the corrected files to GitHub, then select **Manual Deploy > Deploy latest commit**. The new logs should show Node 24.x and `npm ci --omit=dev`, not `npm install && npm run build`. A manually created service does not automatically adopt changes from `render.yaml`; update its dashboard settings explicitly. npm audit warnings are separate from this missing-script error.

## Before starting

- Push the current application changes to the GitHub repository you will import on both platforms. Never commit private `.env` files.
- Use Node.js 24.x on both hosts.
- Use MongoDB Atlas with transaction support, not the local `127.0.0.1` database URI.
- **The current app needs paid Render compute and a persistent disk.** Gmail SMTP uses port 587; Render Free blocks outbound SMTP ports 25, 465, and 587. Free services cannot attach persistent disks, and their local uploads disappear on restart or redeploy. A free-only setup needs separate HTTPS email delivery and external document storage integrations before deployment.

References: [Render Free limitations](https://render.com/docs/free), [persistent disks](https://render.com/docs/disks), [Node versions](https://render.com/docs/node-version).

## 1. Prepare MongoDB Atlas

1. Create an Atlas cluster and a database user with read/write access to the application's database.
2. Copy the application's `mongodb+srv://` connection string, including a database name such as `travelflow`. URL-encode special characters in the database password.
3. Configure Atlas Network Access to allow your Render service's outbound IP ranges. Find these in the Render dashboard for the selected service/region.
4. Keep the connection string private; it belongs only in Render's environment variables.

If existing local records must be preserved, back up and migrate that database separately before switching to Atlas. Do not run demo seeding against production data.

## 2. Deploy the Render backend

<<<<<<< HEAD
=======
### Supabase document storage

New uploads now use Supabase Storage rather than the Render filesystem. Set these **backend-only** environment variables in Render:

```dotenv
UPLOAD_STORAGE=supabase
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SECRET_KEY=YOUR_SERVER_SECRET_KEY
SUPABASE_STORAGE_BUCKET=booking-documents
```

A legacy `SUPABASE_SERVICE_ROLE_KEY` may be used instead of `SUPABASE_SECRET_KEY`. Never add either key to Vercel/frontend variables. Run `npm run storage:setup` from the backend with these variables set (or create a **private** `booking-documents` bucket manually with a 5 MB limit and PDF/JPEG/PNG/WEBP allowed). Restart/redeploy the backend after configuring it. No anonymous upload/download policies are needed: the backend authorizes requests using existing app accounts.

Keep any existing persistent disk and `UPLOAD_DIR` for historical local documents. They are not migrated or removed automatically. A new deployment with no local documents does not need a document disk; paid compute is still required for the Gmail SMTP configuration described below. The Blueprint retains its disk for backward compatibility.

>>>>>>> 0ff9c8a (updated)
Import the repository using **New > Blueprint** and its [render.yaml](../render.yaml). It defines a paid Starter service and a 1 GB persistent disk. Review billing before creating it.

Alternatively, use **New > Web Service**, connect the same repository, and enter:

| Setting | Value |
| --- | --- |
| Runtime | Node |
| Root directory | `backend` |
| Build command | `npm ci --omit=dev` |
| Start command | `npm start` |
| Health check path | `/api/health` |
| Instance | Paid compute, with a persistent disk |
| Disk mount path | `/var/data` |
| Disk size | 1 GB initially |

Set the following private environment variables in Render (replace every placeholder):

```dotenv
NODE_ENV=production
NODE_VERSION=24
MONGO_URI=mongodb+srv://DATABASE_USER:DATABASE_PASSWORD@YOUR_CLUSTER/travelflow?retryWrites=true&w=majority
JWT_SECRET=REPLACE_WITH_A_LONG_RANDOM_SECRET
ADMIN_EMAIL=your-admin-email@example.com
ADMIN_PASSWORD=REPLACE_WITH_A_STRONG_INITIAL_PASSWORD
FRONTEND_URL=https://YOUR_FRONTEND.vercel.app
ALLOW_DEV_RESET_TOKEN=false
UPLOAD_DIR=/var/data/travelflow
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-sending-account@gmail.com
SMTP_PASSWORD=YOUR_GOOGLE_APP_PASSWORD_WITHOUT_SPACES
SMTP_FROM="TravelFlow <your-sending-account@gmail.com>"
```

- The Blueprint generates `JWT_SECRET` automatically; for manual setup, use at least 32 cryptographically random characters.
- Set your intended Vercel production URL initially, then replace it with the actual assigned URL in step 4. The first `FRONTEND_URL` origin is used in password-reset links.
- Do not copy your local `PORT`: Render provides it automatically.
- Do not use `npm run demo`, localhost database settings, or demo passwords in production.
- Only files inside `/var/data` are persistent. Keep backups of Atlas data and uploaded documents.

After deployment, save the backend URL, for example `https://YOUR_BACKEND.onrender.com`. Open `https://YOUR_BACKEND.onrender.com/api/health`; it must return HTTP 200 with `status: "ok"`.

## 3. Deploy the Vercel frontend

In Vercel, choose **Add New > Project** and import the same GitHub repository:

| Setting | Value |
| --- | --- |
| Framework preset | Vite |
| Root directory | `frontend` |
| Node.js version | 24.x |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |

Set this environment variable for the Production environment before deploying:

```dotenv
VITE_API_BASE_URL=https://YOUR_BACKEND.onrender.com/api
```

The `/api` suffix is required. This is public, build-time configuration: never put database credentials, JWT secrets, or SMTP passwords in Vercel frontend variables. Changing this value requires a new frontend deployment.

The existing [vercel.json](../frontend/vercel.json) supports React Router deep-link refreshes. See [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite).

## 4. Connect the deployed URLs

1. Copy the actual Vercel production URL.
2. In Render, set `FRONTEND_URL` to that exact origin, such as `https://travelflow-yourteam.vercel.app`, with no trailing slash or page path.
3. Save the setting and redeploy/restart the Render service.
4. Ensure Vercel's `VITE_API_BASE_URL` matches the actual Render API URL, ending in `/api`; redeploy Vercel if you change it.

Additional approved origins may be listed in `FRONTEND_URL`, comma-separated. Keep the main production origin first and avoid wildcards. Preview deployment URLs are not automatically authorized.

## 5. Check the deployed application

- Confirm `/api/health` returns 200.
- Sign in as Admin and change the initial password. A fresh Atlas database needs company policies, cost centers, and user assignments configured by Admin.
- Create a user using an inbox you control and confirm the welcome email arrives. Test Forgot password and verify its link opens the Vercel reset-password page.
- Refresh `/requests` and `/profile` directly to verify SPA routing.
- Complete a test travel request through Manager review, Finance approval, booking/payment recording, and employee document download.
- Confirm unrelated employees cannot access each other's documents.
- Restart the Render service and confirm uploaded documents remain available.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Browser calls localhost | Correct `VITE_API_BASE_URL` in Vercel and redeploy the frontend |
| CORS error | Render `FRONTEND_URL` must exactly match the browser origin; redeploy after changing it |
| Health check is 503 or startup fails | Atlas connection string, database permissions, network allowlist, and transaction-capable cluster |
| Emails fail after moving to Render | Use paid compute for Gmail SMTP, a valid Google App Password, and the matching sender |
| Reset link points to localhost | Set the real Vercel production origin first in `FRONTEND_URL` |
| Documents disappear | Attach the persistent disk and use `UPLOAD_DIR=/var/data/travelflow` |
| Existing admin password differs | `ADMIN_PASSWORD` initializes the first Admin; it does not overwrite an existing account's password |
| Reused email still reports a duplicate | Ensure the new backend deployed successfully; startup installs the live-account email index |

The app stores real payment records but does not execute payments. Removed budget-settlement or reimbursement actions are not part of deployment validation.
