# FreelancerFlow — Full Audit Report

**Date:** 2026-12-09
**Scope:** `backend/` (Express 5 + Mongoose REST API) and `frontend/` (React 19 + Vite SPA)
**Goal:** Verify that both halves build, boot, and work together; fix what was broken; document what remains.

---

## 1. Executive summary

The project was **not runnable end-to-end** when this audit started. The three blocking problems were:

1. **The backend API returned HTTP 500 for every request outside tests.** `express-mongo-sanitize` and `xss-clean` assign to `req.query`, which is a getter-only property in Express 5. The assignment throws, so every request failed before reaching a route. The test suite masked this because sanitizers are skipped when `NODE_ENV=test`.
2. **The backend test suite could not run at all.** Jest requires `backend/.env.test`, which was absent (and would be gitignored anyway). Every worker exited during config validation. Once that was fixed, the in-memory MongoDB setup still failed because the MongoDB driver ≥ 7.6 loads `os` via `import()`, which Jest's CommonJS runtime rejects, producing a handshake error and a 30 s hang per suite.
3. **The frontend pointed at the wrong backend port.** The Axios base URL defaulted to `http://localhost:5001/api`, the backend listens on `5000`, and Vite has no dev proxy. Every API call failed in local development.

After the fixes, **all automated checks pass** and a full API smoke test (signup → client → project → time log → invoice → payment → PDF → reports) succeeds:

| Check | Before | After |
|---|---|---|
| Backend tests (Jest) | 4/5 suites error, 17 tests only | **5 suites, 74 tests passing** |
| Frontend tests (Vitest) | 42 passing | **42 passing** |
| Frontend production build | Passed | **Passed** |
| Backend lint | No config — could not run | **0 errors, 7 warnings** |
| Frontend lint | No config — could not run | **0 errors, 37 warnings** |
| API smoke test (dev mode, sanitizers on) | Blocked by 500s | **Passed** |

---

## 2. How the system is put together

- **Backend:** `backend/src/index.js` builds the Express app; `routes/` → `controllers/` → `models/`. Auth is JWT via `middleware/authMiddleware.js`. Validation is Joi via `middleware/validateMiddleware.js`. Responses generally use `{ success, data }`, but several controllers use `{ success, error }` instead.
- **Frontend:** `main.jsx` defines all routes (not `App.jsx` or `routes/AppRoutes.jsx`). `AuthContext` owns the JWT in `localStorage`. Each page calls a thin module in `src/api/`.
- **Database:** MongoDB via Mongoose. `userId` on every document is the tenancy key for data isolation.
- **Tests:** Jest + Supertest + `mongodb-memory-server` (backend); Vitest + Testing Library (frontend).

---

## 3. Blocking issues found and fixed

### 3.1 Backend — every request returned 500 (critical)

**Cause:** Both sanitizers mutate `req.query`:

```js
// express-mongo-sanitize / xss-clean internals
req.query = sanitize(req.query); // TypeError in Express 5
```

Reproduced directly:

```
GET /query -> 500 {"message":"Cannot set property query of #<IncomingMessage> which has only a getter"}
POST /body -> 500 {"message":"Cannot set property query of #<IncomingMessage> which has only a getter"}
```

**Fix:** Added `backend/src/middleware/sanitizeMiddleware.js`, which walks `req.body`, `req.params`, and `req.query` **in place**:
- removes keys starting with `$` or containing `.` (NoSQL operator injection),
- strips HTML tags from string values while keeping their text.

`backend/src/index.js` now uses it, and both incompatible packages were removed from `backend/package.json`.

Verified: `POST /body { email: { $gt: '' }, note: '<img …>Hello' }` is stored as `{ email: {}, note: 'Hello' }`, and normal requests return 200.

### 3.2 Backend — test suite could not run (critical)

**Causes, in the order they appeared:**
1. `backend/.env.test` was missing → `config.js` called `process.exit(1)` before tests started.
2. A second, hidden failure: MongoDB driver ≥ 7.6 resolves runtime adapters with `await import('os')`. Jest's CommonJS runtime rejects the dynamic import, so the client handshake metadata omits the required `driver` sub-document and the server refuses the connection. With the default 30 s `serverSelectionTimeoutMS` this looks like a hang.

**Fix:**
- `setup/env.js` now supplies defaults (`NODE_ENV`, `MONGO_URI`, a ≥ 32-character `JWT_SECRET`, `FRONTEND_URL`, `ENABLE_SWAGGER=false`) so no committed env file is needed.
- `setup/globalSetup.js` + `setup/globalTeardown.js` start/stop **one** `mongodb-memory-server` for the whole run; the URI is passed to workers through `setupFiles`.
- `setup/testDb.js` passes `runtimeAdapters: { os: require('os') }` (the documented workaround) and a 10 s server-selection timeout.
- `jest.config.js` sets `maxWorkers: 1` because the suites share one database and clear collections between tests.

Result: 74/74 tests pass in ~7 s (previously every suite timed out).

### 3.3 Frontend — API calls went to the wrong port (critical)

`frontend/src/api/axioInstance.js` defaulted to `http://localhost:5001/api` while the backend listens on `5000`; `frontend/.env.example` documented the wrong port too.

**Fix:** both now use `http://localhost:5000/api`.

### 3.4 Neither lint script could run

- Backend: `backend/.eslintrc.json` was missing, so ESLint exited with “couldn't find a configuration file”.
- Frontend: ESLint 9 is installed but `frontend/eslint.config.js` (flat config) was missing, so `npm run lint` failed with the flat-config migration error.

**Fix:** added `backend/.eslintrc.json` (`eslint:recommended`, Node + ES2022 + Jest) and `frontend/eslint.config.js` (recommended + React Hooks + React Refresh, with the React Compiler rules disabled because they flag established patterns in this codebase). Also removed a genuine `no-useless-catch` in `api/adminApi.js`.

Result: backend **0 errors / 7 warnings**, frontend **0 errors / 37 warnings** (unused variables and similar).

---

## 4. Backend correctness and security fixes

### 4.1 Invoices — cross-tenant access (high)

`downloadInvoice` and `markAsPaid` looked invoices up with `findById(req.params.id)` and never checked ownership. Any authenticated user who knew an invoice id could download another user's invoice PDF or mark it paid.

- Both now query `{ _id, userId: req.user._id }`.
- `markAsPaid` now sets `amountPaid = totalAmount`. Previously it set `status = "paid"` only, leaving `amountPaid: 0` and a full `amountDue`.

### 4.2 Invoices — mass assignment (high)

`updateInvoice` did `Object.assign(invoice, req.body)`, allowing a client to overwrite `userId`, `_id`, `amountPaid`, `invoiceNumber`, and totals. It also never recalculated `subtotal` when line items changed.

**Fix:** explicit whitelist (`items`, dates, `taxRate`, `discountAmount`, late-fee fields, `notes`, `status`, `currency`) and `subtotal` recomputation from the new items.

### 4.3 Invoices — missing fields and numbering collisions (medium)

- `createInvoice` silently ignored `issueDate`, `lateFeeRate`, and `lateFeeType` sent by the UI. They are now persisted (with `lateFeeType` validated).
- Invoice numbers came from `countDocuments() + 1`, so deleting an invoice and creating another produced a duplicate key error (the unique index `{ userId, invoiceNumber }` rejects it). The helper now derives the next number from the highest existing number for the year and supports > 9999.

### 4.4 Invoices — PDF failed for invoices without a project (medium)

Invoices may have no `projectId` (manual line items), but `downloadInvoice` returned 404 when no project was found and `pdfGenerator` dereferenced `project.title`.

**Fix:** project is optional in both places.

### 4.5 Time logs — cross-tenant writes and mass assignment (high)

`createTimeLog` accepted any `projectId`; a user could log time against another user's project. `updateTimeLog` accepted the raw body, including `userId`, `invoiced`, and `invoiceId`.

**Fix:** project ownership is verified on create and update; only `projectId`, `hours`, `description`, `notes`, `date`, and `billable` are writable; errors now use the shared error middleware consistently.

### 4.6 List filters were ignored (medium — broke UI screens)

- `GET /api/project` ignored `client`, `clientId`, `status`, `search`, `page`, and `limit`. `ClientDetailsPage` and `ProjectsListPage` pass these, so the project list on a client page showed every project.
- `GET /api/invoice` ignored `clientId`, so a client's page listed all invoices.

**Fix:** both endpoints now apply the filters. Project search terms are regex-escaped to avoid ReDoS/injection, and the response includes `total`, `page`, and `totalPages`.

### 4.7 No way to create an admin (high)

The admin dashboard (`/admin`) and `GET /api/admin/metrics` require `role === 'admin'`, but nothing in the application could grant that role, so the feature was unreachable.

**Fix:** added a bootstrap path:
- `backend/src/utils/adminBootstrap.js` — `seedAdmin({ email, password, fullName })` creates an admin, or promotes an existing account without overwriting its password.
- `backend/scripts/seedAdmin.js` + `npm run seed:admin` — reads `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` from the environment or `backend/.env`, connects to `MONGO_URI`, reports the outcome, and exits non-zero on failure.
- Documented in the README and `backend/.env.example`.

Covered by `backend/src/__tests__/adminBootstrap.test.js` (6 tests): created admin can sign in and read platform metrics, promotion keeps the existing password, repeated runs are idempotent, and password/email validation is enforced.

### 4.8 CORS ignored configuration (low)

`allowedOrigins` was hardcoded and never included `config.frontendUrl`, so changing `FRONTEND_URL` for a deployment did not affect CORS.

**Fix:** `config.frontendUrl` is now part of the allow-list.

---

## 5. Frontend contract and UI fixes

| Page / component | Problem | Fix |
|---|---|---|
| `ProjectsListPage` | Fell back to hardcoded **mock projects** on any API error, showed fake stats (`156 h`), client filter used company names as values, status filter used `Active`/`Overdue` which the API never returns | Removed mock fallback; real `/client` options; statuses `active`/`on_hold`/`completed`/`cancelled`; `?? 0` stat fallbacks |
| `ClientsListPage` | Status filter offered `paid`/`pending`/`overdue`, but clients are `Active`/`Archived`, so filtering always returned nothing | Offers `Active`/`Archived` |
| `ClientStatusBadge` | Only knew `paid`/`pending`/`overdue`; `Active` rendered as “Pending” | Handles client and invoice states |
| `EditClientPage` | Sent a flat `address` string; the model stores `billingAddress.street` etc., so Mongoose strict mode **silently discarded the address** | Loads and saves the nested `billingAddress` object; added city/state/ZIP/country fields |
| `InvoiceDetailsPage` | Read `response.data.payments`, but the API returns `data: [...]`; payment history was always empty | Reads the actual array shape |
| `InvoicesListPage` | “Unpaid” filter matched no stored status; `draft`/`sent`/`partial` all displayed “Unpaid”; outstanding amount ignored `amountPaid` | Real status options and badges; outstanding subtracts payments |
| `EditProjectPage` | Hard-required `hourlyRate`, so fixed-price projects could not be saved; sent `on-hold` while the enum is `on_hold`; had no billing-type field | Adds billing type, conditional hourly/fixed validation, correct enum |
| `Select` | Ignored `children`; `EditTimeLogPage` renders `<option>` children, so its project dropdown was **empty** and the form could not be submitted | Renders `children` in addition to `options` |
| `TimeLogsPage` | “This Month” subtitle was hardcoded to `December 2025` | Uses the current month |

---

## 6. Verification performed

All commands run from the repository root.

```bash
# Backend
cd backend && npx jest --runInBand
# → Test Suites: 5 passed, 5 total
# → Tests:       74 passed, 74 total

cd backend && npx eslint src
# → 0 errors, 7 warnings

# Frontend
cd frontend && npx eslint .
# → 0 errors, 37 warnings

cd frontend && npx vite build
# → ✓ built (chunk-size warning only)

cd frontend && npx vitest run
# → Test Files 5 passed, Tests 42 passed

# End-to-end smoke (temporary script, since removed)
# signup → client (XSS payload stripped) → project → time log → invoice
# → partial payment → mark paid (amountPaid = total) → PDF (with and without project)
# → dashboard → all 5 reports → filters → admin 403 → expense → unauthenticated 401
# → SMOKE TEST PASSED
```

Caveats about what was **not** verified:
- No browser was opened; UI behavior was verified by build, unit tests, and code inspection, not by clicking through.
- No real MongoDB/OAuth/Firebase credentials were used; tests use an in-memory server and Firebase is optional.
- The smoke test ran in development mode against an in-memory database. Staging/production deployment behavior was not exercised.

---

## 7. Remaining issues (not fixed in this pass)

### Resolved during this pass

1. **No way to create an admin** — added `npm run seed:admin` and a promotion path (see §4.7).

### High / worth scheduling next

2. **Deleting a client leaves orphaned data.** `deleteClient` removes only the client; its projects, time logs, and invoices remain and still reference the deleted id. The UI confirmation says “will remove all associated data”, which is false. Either cascade, block deletion when dependents exist, or correct the message.
3. **Dead Stripe route references an uninstalled package.** `backend/src/routes/stripeWebhookRoutes.js` requires `stripe`, which is not in `package.json`, and the router is never mounted. It is currently inert, but any attempt to mount it crashes the server. Delete it or add the dependency and mount it with raw-body verification.

### Medium

4. **Inactive/duplicate frontend files.** `App.jsx` returns `null`, `routes/AppRoutes.jsx` is empty, and `pages/auth/LoginPage.jsx` / `RegisterPage.jsx` are unused (routing uses `AuthPage`). `LoginPage` contains a dead `/forgot-password` link and social buttons with no handlers. Removing these avoids future confusion (the tests still cover `LoginPage`).
5. **Notifications are unfinished in the UI.** `Topbar` hardcodes `notifications = []` and navigates with `window.location.href`; the sidebar has no link to the existing `/notifications` page.
6. **No refresh-token flow.** `JWT_REFRESH_EXPIRE` is configured but unused; sessions simply expire and the Axios interceptor hard-redirects to `/login`, discarding the current page.
7. **Test coverage is narrow.** Backend tests cover auth, clients, projects, health, and middleware only. Invoices, payments, time logs, expenses, reports, notifications, and admin have no tests — precisely the areas where this audit found the most defects.
8. **Invoice page hardcodes `$`.** `InvoiceDetailsPage` formats amounts as `$…` instead of using the user/client currency (`formatAmount`), so INR/EUR invoices display the wrong symbol.
9. **Invoices list is fully client-side.** No pagination or server-side search/filter; large accounts will load every invoice.
10. **`authController` ignores `config.bcryptRounds`**, hashing with a hardcoded 10.
11. **Swagger is nearly empty.** Only `firebaseAuthController` has JSDoc annotations, so `/api-docs` documents little of the real API.

### Low / polish

12. **Response shape inconsistency:** most controllers return `{ success, message }` on errors; others return `{ success, error }`. Standardise on one (the frontend reads both).
13. **N+1 queries** in `reportController.getProjectReport` (three aggregations per project).
14. **Dashboard “this month”** uses invoice `updatedAt`, so editing an old paid invoice moves revenue into the current month.
15. **Frontend bundle is 1.18 MB** (324 KB gzip) with no code splitting; Recharts and Firebase are the main contributors.
16. **`getClients` does no server-side search/status filtering**; `ClientsListPage` filters the full list in the browser.
17. **README/architecture drift:** the README says Joi validates requests generally, but only signup/login/profile/password/client/project are validated; other resources have controller-level checks only.

---

## 8. Environment notes

- The two `package-lock.json` files were generated by `npm install` (the repo had none). Committing them makes `npm ci` in the `Dockerfile` reproducible and is recommended.
- `backend/src/__tests__/setup/.mongo-uri` is a transient Jest file and has been added to `.gitignore`.
- First backend test run downloads a MongoDB binary for `mongodb-memory-server` (~100 MB); subsequent runs are fast.
- `frontend/src/pages/landingpage/LandingPage.jsx`, `frontend/src/styles/landingpage.css`, `frontend/public/`, and `pulseboard-source/` contained changes that were already present in the working tree and were **not** made or modified by this audit.

---

## 9. Recommended order of work

1. Fix client-deletion semantics (cascade, block, or correct the confirmation text).
2. Remove or implement the Stripe webhook module.
3. Add backend tests for invoices, payments, and time logs (the areas with the security fixes).
4. Finish notifications UI and remove the unused auth pages.
5. Add pagination/code splitting and correct invoice currency formatting.
