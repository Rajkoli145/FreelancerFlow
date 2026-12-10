# Firebase and Vercel migration

## Current state

- The React frontend is the Vercel project `freelancer-flow` (root directory `frontend/`).
- The Vercel project `freelancer-flow-api` exists but is not connected or deployed yet.
- The running backend still uses MongoDB and its own JWTs. `VITE_FIREBASE_EMAIL_AUTH` defaults to `false` so existing email login keeps working while accounts are imported.
- The Firebase CLI login on this machine needs reauthentication. No live MongoDB data has been copied.

## Required configuration

1. Confirm which Firebase project will hold Authentication and Firestore. Enable Email/Password, Google, and GitHub in Firebase Authentication. Add the Vercel frontend domain to authorized domains. Set the GitHub OAuth callback to the Firebase handler URL shown in the console.
2. Configure the frontend Vercel project with `VITE_FIREBASE_*` from the Firebase web app and, after backend deployment, `VITE_API_URL=https://<backend-domain>/api`. The web config is public application configuration; never put a service-account private key in the frontend.
3. Configure the backend Vercel project with `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`. During the compatibility phase it also needs `MONGO_URI`, `JWT_SECRET`, and `FRONTEND_URL`. Keep the backend secret values in Vercel environment variables.

## Data transition

1. Export a MongoDB backup and record collection counts.
2. With source MongoDB and target Firebase credentials in `backend/.env`, run `node scripts/migrateMongoToFirestore.js` to inspect counts. It writes nothing by default.
3. Run the same command with `--apply` to copy records. It preserves MongoDB document IDs, converts references to strings, imports bcrypt email accounts to Firebase Auth, and never overwrites existing Firebase accounts or Firestore documents. MongoDB remains untouched.
4. Run with `--verify` to check each source document exists in Firestore and every source user has a matching Firebase Auth account. Investigate any mismatch before switching the API.
5. Replace all MongoDB model queries and aggregations in the Express controllers with Firestore operations, then run API tests against the Firestore emulator. Only then deploy the backend to Vercel and change the frontend API URL.
6. Enable `VITE_FIREBASE_EMAIL_AUTH=true` only after account import and backend verification. Redeploy the frontend to apply the setting.

Rollback is to restore the previous frontend deployment and `VITE_API_URL`, turn off `VITE_FIREBASE_EMAIL_AUTH`, and continue using MongoDB. Do not delete the MongoDB database or old backend until the new API and migrated data are verified in production.
