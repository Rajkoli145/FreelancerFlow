# Firebase and Vercel setup

Use the existing Firebase project `freelancerflow-46e27` and its registered web app `freelancerflow`. Start with empty app records in Firestore; no MongoDB data import is required. Keep the old MongoDB database and Render service available until the Vercel deployment passes end-to-end checks.

## Hosting

- Frontend: existing Vercel project `freelancer-flow`, root directory `frontend/`.
- API: new Vercel project `freelancer-flow-api`, root directory `backend/`.
- The frontend API setting must be `VITE_API_URL=https://<api-project-domain>/api`.

## Firebase

1. Use the existing Firebase project and web app. The repository's `.firebaserc` selects it for Firebase CLI commands.
2. Email/Password, Google, and GitHub are enabled. `freelancer-flow-seven.vercel.app` is already an authorized domain. Verify the GitHub OAuth app callback settings before the production switch.
3. The `(default)` Firestore database exists in `asia-south1` (Standard, free tier). `firestore.rules` is deployed and denies all direct client access; the Express API must perform authenticated reads and writes.
4. Set the frontend `VITE_FIREBASE_*` variables from the existing web app config. Set `VITE_FIREBASE_EMAIL_AUTH=true` only after the API is deployed and verified.
5. Set the API project's `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` from a service account. Keep the private key in Vercel environment variables, never in Git or the frontend.

The current MongoDB controllers are still being replaced by Firestore code. Do not switch `VITE_API_URL` or enable Firebase email login until those API routes and deployment checks pass.

## Migration status

- The API is deployed to Vercel at `https://freelancer-flow-api.vercel.app` with
  `DATA_STORE=firestore`; `backend/` is the project root directory and
  `backend/vercel.json` rewrites every path to the Express handler.
- Invoices, payments (including Stripe webhooks), reports and PDF downloads run
  on Firestore. Stripe events are idempotent per payment intent.
- The frontend production deployment uses `VITE_API_URL=https://freelancer-flow-api.vercel.app/api`,
  the existing Firebase web config, and `VITE_FIREBASE_EMAIL_AUTH=true`.
- Verified on production: Firebase email sign-in, client/project/time-log
  creation, invoice generation from unbilled hours, PDF download, partial and
  full payments, overpayment rejection, dashboard, and all five reports.
- `npm run test:firestore` in `backend/` runs the Firestore integration suite
  against the local emulator.
