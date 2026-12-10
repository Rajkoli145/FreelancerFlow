# Firebase and Vercel setup

The new Firebase project starts with empty Authentication and Firestore data. The old MongoDB database and Render service are not needed after cutover.

## Hosting

- Frontend: existing Vercel project `freelancer-flow`, root directory `frontend/`.
- API: new Vercel project `freelancer-flow-api`, root directory `backend/`.
- The frontend API setting must be `VITE_API_URL=https://<api-project-domain>/api`.

## Firebase

1. Create a Firebase project and register a web app.
2. Enable Email/Password, Google, and GitHub under Authentication > Sign-in method. Add the Vercel frontend domain under authorized domains. For GitHub, create an OAuth app and use the Firebase callback URL shown in the provider settings.
3. Create a Firestore database. Use server-only access for app records; the Express API will verify Firebase ID tokens before reading or writing them.
4. Set the frontend `VITE_FIREBASE_*` variables from the web app config. Set `VITE_FIREBASE_EMAIL_AUTH=true` only after the API is deployed and verified.
5. Set the API project's `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` from a service account. Keep the private key in Vercel environment variables, never in Git or the frontend.

The current MongoDB controllers are still being replaced by Firestore code. Do not switch `VITE_API_URL` or enable Firebase email login until those API routes and deployment checks pass.
