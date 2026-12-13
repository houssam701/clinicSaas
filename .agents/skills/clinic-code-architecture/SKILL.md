---
name: clinic-code-architecture
description: Mandatory code structure for the Clinic SaaS app — where server actions live and how they are named, no hardcoded URLs (PATHS / API_PATHS in src/config/path.ts), the shared server-side API client (sendApiJson / serverApiFetch), where helpers go, Zod messages, and the SOLID + performance rules. Use before adding or changing any page, form, server action, API call, or API route.
---

# Clinic SaaS Code Architecture Rules

These rules are mandatory for every agent working on this codebase. Follow the
existing examples named below instead of inventing a new pattern.

---

## 1. Server Actions (STRICT)

> [!IMPORTANT]
> **Server actions NEVER live inside `src/app/`.** No `actions.ts` / `action.ts`
> next to pages.

- **Location:** `src/actions/`
- **One action per file, named after what it does**, in kebab-case:
  `create-user.ts` → `createUserAction`, `update-user.ts` → `updateUserAction`,
  `delete-user.ts` → `deleteUserAction`, `login.ts` → `loginAction`,
  `logout.ts` → `logoutAction`.
- Every file starts with `"use server";`.
- **Only export the action itself (plus types).** Every export of a
  `"use server"` file becomes an endpoint the browser can call, so helpers,
  constants and mappers go in `src/lib/` (see §3).
- Actions that need an id take it as the first argument and are bound in the
  page: `updateUserAction.bind(null, user.id)`.
- After a successful mutation: `revalidatePath(PATHS.<list>())`, then either
  `redirect(...)` (forms) or return `{}` (in-place actions like delete).

---

## 2. Calling the API from the server (STRICT)

> [!IMPORTANT]
> **Never call `fetch(apiUrl(...))` directly** in actions or server components.
> Use the shared client in `src/lib/server-api.ts`.

| Need | Use |
|---|---|
| Mutation from a server action (POST/PUT/PATCH/DELETE, optional JSON body) | `sendApiJson(path, method, body?)` — returns `Response \| null` (`null` = network failure, never throws) |
| Read from a Server Component (GET) | `serverApiFetch(path)` |

- Both forward the caller's cookies, so the API route's `auth()` sees the same
  session. **The API routes are the single place where access is checked** —
  pages and actions must go through them, not call repositories directly.
- Always handle `null` from `sendApiJson`:
  ```ts
  const response = await sendApiJson(API_PATHS.users.list(), "POST", body);
  if (!response) return { error: "Network error — please try again." };
  ```
- Load independent data in parallel with `Promise.all([...])`.
- Build API paths with `API_PATHS` from `src/config/path.ts` (§3), never by hand.

---

## 3. URLs and paths (STRICT)

> [!IMPORTANT]
> **No hardcoded URL paths.** Never write `"/platform/users"`,
> `` `/platform/users/${id}/edit` ``, `"/api/clinics"`, `"/"` etc. in a page,
> component, action, config or API route.

- Every path lives in **`src/config/path.ts`**:
  - `PATHS` — pages (for `href`, `<Form action>`, `redirect`, `revalidatePath`,
    navigation configs, role homes).
  - `API_PATHS` — internal API routes (for `sendApiJson`, `serverApiFetch`).
- Paths with an id or filters are **functions**; they encode ids and drop
  empty query params via `withQuery`:
  ```tsx
  <Link href={PATHS.platform.users.edit(user.id)}>Edit</Link>
  <Link href={PATHS.platform.users.list({ role, clinic_id })}>Admins</Link>
  redirect(PATHS.platform.users.list({ created: 1 }));
  revalidatePath(PATHS.platform.users.list());
  await serverApiFetch(API_PATHS.users.list({ role, clinic_id }));
  await sendApiJson(API_PATHS.users.detail(userId), "PATCH", body);
  ```
- **New page or API route → add its entry to `path.ts` first**, then use it.
  Group entries the way the URL is nested (`PATHS.platform.users.*`,
  `API_PATHS.patients.documents(id)`).
- Do not hand-build query strings (`` `?role=${role}` ``) or
  `encodeURIComponent` ids in call sites — that is `path.ts`'s job.
- `LOGIN_PATH` and `ROLE_HOME_PATH` in `src/config/role-routes.ts` read from
  `PATHS`; keep them that way.

---

## 3b. Lists & pagination (STRICT)

> [!IMPORTANT]
> **Every list that can grow is paginated** in the database, the API and the UI.
> Never load a whole table and slice it in TypeScript.

- **Query schema:** extend `PaginationQuerySchema` from `src/types/pagination.ts`
  (`page` default 1, `limit` default `DEFAULT_PAGE_SIZE` = 20, max 200):
  `export const ListXQuerySchema = PaginationQuerySchema.extend({ ...filters })`.
- **Repository:** return `PaginatedResult<T>` (`{ data, total }`). Build the
  filtered query once in a private `listQuery(filter)`, then run the page and the
  count in parallel:
  ```ts
  const [data, agg] = await Promise.all([
    query.orderBy(...).limit(limit).offset(pageOffset({ page, limit })).all(),
    query.aggregate((a) => ({ count: a.count() })),
  ]);
  ```
  Example: `UserRepository.findPage`.
- **API response:** `{ <items>, total, page, limit }` (e.g. `{ users, total, page, limit }`).
- **UI:** use `<Pagination>` from `src/components/ui/pagination.tsx`, which needs no client JS:
  ```tsx
  <Pagination
    page={page}
    pageSize={PAGE_SIZE}
    total={total}
    itemLabel="users"
    hrefForPage={(p) => PATHS.platform.users.list({ role, clinic_id, page: p })}
  />
  ```
  `hrefForPage` must keep the current filters. Filter links and filter forms must
  **not** carry `page`, so changing a filter goes back to page 1.
- In the page: read `page` from `searchParams` (bad values fall back to 1), and
  if `page` is past the last page while `total > 0`, `redirect` to the last page
  (this happens after deleting the last row of the last page).
- Page-number math (`getPageItems`, `pageRange`, `totalPages`) lives in
  `src/lib/pagination.ts`. Reuse it; don't rewrite it.

---

## 4. Shared helpers

- **Feature form helpers** (form readers, API-error → form-state mappers,
  form state types) go in `src/lib/<feature>-form.ts`.
  Example: `src/lib/user-form.ts` (`readUserForm`, `toUserFormState`,
  `UserFormState`).
- Map API status codes to form errors in **one** function per feature
  (400 → field errors, 409 → conflict field, 401/403 → session message,
  404 → not found, null → network error). Do not repeat this per action.

---

## 5. Forms & UI components

- One component per job (SRP). Reuse one form for create **and** edit:
  `src/components/platform/user-form.tsx` takes `mode` and an injected
  `action` (dependency inversion) — mode-specific text lives in a lookup
  table (`MODE_COPY`), not in `if`s scattered through the markup (OCP).
- Form inputs are **controlled** (`useState`) so React 19 does not clear them
  after a failed submit.
- Show API field errors under each field (`fieldErrors[name][0]`) and a
  general banner for `error`.
- Shared form pieces live in `src/components/ui/form-field.tsx` (`inputClass`, `labelClass`,
  `FieldError`, `FormAlert`, `SubmitButton`); use them in new forms instead of copying them.
- Delete buttons use `<DeleteButton>` from `src/components/ui/delete-button.tsx`: pass a bound
  server action (`deletePatientAction.bind(null, id)`) and, from a detail page, `redirectTo`.
- Links that open a stored URL render only `http(s)` links, and the API schema accepts only
  those (`z.url({ protocol: /^https?$/ })`), so a `javascript:` URL can never become an `href`.
- Confirmations use `<ConfirmDialog>` from `src/components/ui/confirm-dialog.tsx`
  (native `<dialog>`, no modal library). Never put a `<dialog>` directly inside a
  table cell or scroll container: `ConfirmDialog` portals to `<body>` and only
  mounts while open. The trigger owns `open` state and calls the action in
  `useTransition`; pass the API error back through `error`.
  Example: `src/components/platform/delete-user-button.tsx`.
- In-place mutations use `useTransition` + the server action.
- **Search-as-you-type never calls the API per keystroke.** Wrap the call in
  `useDebouncedCallback(fn, SEARCH_DEBOUNCE_MS)` from `src/lib/use-debounced-callback.ts` (400 ms after
  typing stops), skip a search for the same text, and drop answers to older searches.
  Example: `src/components/appointments/patient-picker.tsx`.
- Filters/search use `next/form` `<Form>` (client navigation), never a plain
  `<form method="GET">` (that reloads the whole page).
- A filter bar with one search input or select uses `<FilterForm>` from
  `src/components/ui/filter-form.tsx` (wraps `<Form>`): its submit button is
  disabled and Enter does nothing while that field is empty; clearing an
  applied filter is a separate Reset link. Give it `key={currentValue}` so it
  resets after a client-side navigation. Examples: users and clinics lists.

---

## 6. Validation (Zod)

- **Import `z` from `src/lib/zod.ts`, never from `"zod"`.** That module sets
  the project-wide readable messages ("First name is required.",
  "Password must be at least 8 characters.").
- Schemas live in `src/types/<entity>.ts`. Write a custom message only when
  the default would be unclear; never write developer wording such as
  "Invalid clinic_id format".
- Zod 4 cannot `.omit()` a refined schema: keep a base `z.object(...)` and
  refine a separate export (see `CreateUserBaseSchema` in `src/types/users.ts`).

---

## 7. Business rules to preserve

- Exactly **one SuperAdmin** exists. It has `clinic_id = null`; Admin and
  Staff must always have a clinic. Enforced in `POST /api/users` and
  `PATCH /api/users/[id]` — keep these checks when touching user routes.
- Check that a referenced clinic exists before insert/update, so a foreign key
  failure never becomes a 500.

---

### Access (permissions)

- Modules live in `src/config/permissions.ts` (`PERMISSION_MODULES`); never use a free-text
  module name. `Staff` and `Admins` are management modules (see / add / edit + access /
  remove team members) and are for Admins only.
- **Only the SuperAdmin bypasses checks.** Admin and Staff both need the flag:
  `if (caller.role !== UserRole.SuperAdmin) checkModulePermission(caller.id, "Module", "can_x")`.
- **All rules are in `src/services/access.ts`** (pure grid math in `src/lib/permission-grid.ts`):
  - Change anyone's access only through `applyAccessChange` (team check, Staff get no management
    modules, ceiling, save, cascade). Gate team actions with `checkTeamAccess`.
  - Ceiling: an Admin can add only access they hold; access the target already has may be kept.
  - Cascade: `User.created_by_id` records the creator; access removed from a user is removed from
    everyone below them. Every user insert must set `created_by_id`.
  - New Admin: full access (made by the SuperAdmin) or the creator's access (made by an Admin);
    new Staff: none. Admins cannot change roles or their own access.
  - Hierarchy: an Admin manages another Admin (edit, access, password, remove) only if they added them,
    directly or through someone they added (`addedBy`, checked in `checkTeamAccess`). So the clinic owner (added
    by the SuperAdmin) is managed only by the SuperAdmin. Staff stay manageable by any Admin with the Staff module.
  - Password or email of someone else: an Admin may set them only when the target has no access beyond the
    Admin's own (`checkSignInChange`); otherwise signing in as them would be a way up. Lists and pages read
    `can_manage` from `GET /api/users` and `GET /api/users/[id]` to hide Edit, Access and Remove.

- Admin-only modules (`MANAGEMENT_MODULES`: Settings, Staff, Admins) are never given to Staff, and routes for
  them also check the Admin role itself. "Settings" (View / Edit) covers the clinic's own name, time zone and
  currency through `GET/PATCH /api/clinic`; the clinic type stays SuperAdmin-only (it decides clinical fields).
- Clinic sidebar links tied to a module set `module` on the `NavItem` (`src/config/navigation.ts`), in both
  `mainNav` and `bottomNav`;
  `clinicNavigationFor({ grid, showTeam })` hides them when the user cannot view that module.
  Pages read access with `loadMyAccess()` (cached per request) to hide buttons; the API still checks.

### Passwords, sign-in and sessions
- Production sign-in needs `AUTH_URL` (the app's own address) or `AUTH_TRUST_HOST=true` behind a trusted
  proxy; without it Auth.js refuses every request (`UntrustedHost`). Use `AUTH_URL`, not the old `NEXTAUTH_URL`.
  `signIn(..., { redirect: false })` does not throw on such server errors: `/api/auth/login` treats a returned
  `/api/auth/...` URL as a failure (503), never as a success.
- Account emails are case-insensitive: stored trimmed and lowercase (`normalizeEmail` in
  `src/lib/email-address.ts`). The user schemas lowercase on input and `UserRepository` normalizes on every
  read and write; never compare or store an account email any other way.
- Hash and check passwords only with `hashPassword` / `verifyPassword` from `src/lib/password.ts`
  (Argon2id; an unknown account still costs a full check, so timing reveals nothing).
- Sessions re-read the user on every request (`jwt` callback in `src/lib/auth.ts`): role and clinic
  changes apply at once; a deleted user or a changed password ends every session.
- Limits on repeated failures live in `src/config/auth-limits.ts` and `src/services/attempt-limit.ts`
  (stored in the `AuthAttempt` table, so they hold across servers). The sign-in limit is enforced in
  `authorize`, not in a route, so every sign-in path is covered. Per-IP limits belong at the edge (WAF).
- A user changes their own password only through `POST /api/auth/password` (current password required);
  `PATCH /api/users/[id]` refuses a password for yourself. After the change the action signs in again and
  redirects (a redirect, so the page renders with the new session cookie).

- Forgot password: `POST /api/auth/password-reset` always answers the same and sends after the response
  (`after()`), so it never reveals whether an email has an account. Links hold a random token; only its
  SHA-256 is stored (`PasswordResetToken`), it works once (conditional update) for `RESET_LINK_MINUTES`.

### Email (provider-independent)
- Code depends only on the `EmailSender` interface (`src/services/email/`, get it with `getEmailSender()`).
  Resend is one implementation (plain HTTP, no SDK); never call a provider anywhere else.
- Config is `EMAIL_API_KEY` and `EMAIL_FROM` (see `.env.example`). Without a key, development prints emails
  to the server log; production throws instead of silently dropping them.
- Email content lives in `src/emails/<name>.ts` (returns `{ subject, html, text }`): inline styles, a table
  layout, a plain-text version, and every interpolated value HTML-escaped. Never log links that grant access.

### Activity log (audit trail)
- Sensitive actions are recorded with `recordActivity(actor, { clinicId, action, target, summary })`
  (`src/services/activity.ts`) in the API route, after the change succeeded. New kinds of action go in
  `ACTIVITY_ACTIONS` (`src/config/activity.ts`) first. Logged today: money (treatments, payments), people and
  access (users, roles, permissions via `applyAccessChange`), clinic settings, deletions (patients, documents,
  appointments) and cancellations, and security (password changed or reset, reminder unsubscribes).
- `summary` is one readable sentence of what changed (before → after), never medical details or secrets
  (a password set by someone else is noted, never shown). The actor's name is stored as it was then.
- The log is append-only: no update or delete exists in the app or the API. A logging failure is reported to
  the server log and never blocks the action. Read through `GET /api/activity` (Admin with "Activity" view,
  own clinic; the SuperAdmin sees every clinic and platform actions).

### Dental chart (dentistry clinics)
- react-advanced-odontogram (MIT) is pinned and rendered only in `src/components/dental-chart/odontogram-view.tsx`
  (client-only, one per page, `disablePersistence()`: charts never stay in the browser). Nothing else imports it,
  so it can be replaced without touching pages.
- Its CSS is never imported raw: `node scripts/build-odontogram-css.mjs` writes `src/styles/vendor/odontogram.css`
  without its page-wide rules, plus `public/third-party-licenses.txt` (the MIT and third-party notices the license asks to ship; linked from nowhere in the interface, never delete it). Re-run it after
  upgrading the library, and update `ODONTOGRAM_FORMAT` (`src/config/dental-chart.ts`). BienSync's own adjustments
  live in `src/styles/odontogram-theme.css`, all scoped to `.biensync-odontogram`.
- Data: `DentalChart` (one per patient, the library's JSON `{ status, plan }`) and `DentalChartVersion` (a snapshot
  per save, optionally tied to a visit). Routes under `/api/patients/[id]/dental-chart` use `authorizeDentalChart`
  (Patients permission + dentistry clinic). Saves send `expected_updated_at`; a different value is a 409, so nobody
  overwrites someone else's save. Deleting a patient or a clinic removes their charts and history.

### Scheduled jobs (appointment reminders, subscription "ending soon" emails)
- A job is an API route under `/api/cron/` (`API_PATHS.cron.*`) that any scheduler calls with
  `Authorization: Bearer <CRON_SECRET>`; start it with `cronAuthError` (`src/services/cron-auth.ts`: constant-time
  comparison; under 32 characters or unset = jobs off). Schedule: appointment reminders every 15 minutes,
  subscription reminders every hour.
  It answers with counts only, never personal data.
- Keep each run light: indexed queries, a batch cap (`REMINDER_BATCH_SIZE`), pacing under the provider's rate
  limit, and a time budget (`JOB_TIME_BUDGET_MS`, 20 s, in `src/config/cron.ts`: checked before claiming the next item,
  so schedulers that stop waiting at 30 s never log a working run as failed); whatever is left (`deferred`) waits
  for the next run.
- Claim each item with a conditional update (`reminder_sent_at` null → now) before acting, so overlapping
  runs never repeat work. Give the claim back on a temporary failure; keep it on a permanent one (no loops).
- Reminders follow the clinic's `reminders_enabled` / `reminder_days_before` (Settings page). Moving an
  appointment clears `reminder_sent_at`. Emails never include the reason for the visit.
- Patients can opt out (`Patient.email_reminders`): a checkbox on the patient form, and a signed link in every
  reminder (`src/services/reminder-unsubscribe.ts`, HMAC of the patient id). The link's page only asks; the change
  happens on POST (mail scanners open links). Every reminder also carries `List-Unsubscribe` +
  `List-Unsubscribe-Post` (one-click, RFC 8058), which mail providers expect from senders.

### File storage (provider-independent)

- Code depends only on the `FileStorage` interface (`src/services/storage/`, get it with
  `getFileStorage()`). Never import `@aws-sdk/*` or write provider-specific code (R2, AWS, MinIO)
  anywhere else. Configuration is the neutral `STORAGE_*` env vars; switching providers is a
  config change.
- The bucket is private. Uploads: API checks access + type/size, returns a presigned PUT
  (Content-Type is signed); the browser PUTs directly; the save endpoint re-checks the stored
  object with `stat()` (exists, inside the patient's prefix, size, type) and trusts only those
  values. Downloads: an API route checks access, then redirects to a short-lived presigned GET.
- Upload limits and allowed types live in `src/config/documents.ts`. Keys are random
  (`clinics/{clinic}/patients/{patient}/{uuid}.{ext}`); original names stay in the database.
- After a database delete, remove files with `deleteStoredFilesQuietly` (never throws).
- Uploads land in the waiting folder `pending/{clinic}/{patient}/` (`pendingDocumentsPrefix`) and are moved
  to the patient folder (`FileStorage.move`) only when the document is saved. A bucket lifecycle rule
  (prefix `pending/`, delete after 1 day) removes abandoned uploads; never put saved files under `pending/`.
- Storage per clinic = sum of its documents' `size_bytes` (measured in the bucket on save), grouped by
  `PatientDocument.clinic_id` (`StorageRepository`). Every new document sets `clinic_id`; never list the bucket.
- The limit is `Clinic.storage_limit_mb` (null = no limit), set by the SuperAdmin on the Storage page. Check it
  with `storageRoomError` (`src/services/storage-quota.ts`) at both upload steps: the declared size at
  upload-url, the real size on save (over the limit: delete the pending file, 422 `STORAGE_LIMIT`). Stored files
  are never touched.
- Deleting removes the files too, after the database: a document (its key), a patient (its keys), a clinic
  (both folders, `clinicStoragePrefixes`, via `deleteStoredFoldersQuietly`). `deleteFolder` refuses anything
  broader than one clinic folder. Leftovers: `npx tsx src/prisma/clean-orphan-files.ts` (report; `--apply` deletes).

### Clinic subscriptions (paid outside the platform)
- The SuperAdmin records each payment (`SubscriptionPayment`: amount, currency, months, method, note, period).
  `Clinic.paid_until` is always the latest `period_end` (written in the same transaction; recomputed when a
  payment is removed). A payment starts the day after the paid period, or today when nothing is paid ahead
  (`nextPeriod` in `src/lib/subscription.ts`).
- New clinics get `trial_ends_at` = today + `TRIAL_DAYS` - 1. Status (`subscriptionStatus`): trial / active /
  expired / none, compared as UTC calendar days (`platformToday`).
- **Ended = read-only** (`isReadOnly`; "none", no trial and no payment, is not blocked). People can still sign
  in, view, download and change their own password; every change is refused with 403 `code: "READ_ONLY"`
  (`READ_ONLY_MESSAGE`). Enforced by `clinicReadOnlyError` in `src/services/api-guard.ts`:
  `authenticateForModule` calls it for any action but "can_view", and the team routes (users, access) call it
  directly. **A new write route must do one or the other.** Pages get a view-only grid from `loadMyAccess`
  (`readOnly: true`), so add/edit/delete buttons disappear. Nothing is deleted; renewing restores everything.
- `<SubscriptionNotice>`: amber for Admins from `ENDING_SOON_DAYS` before the end; red "read-only" for everyone
  once ended (Admins: contact `SUPPORT_EMAIL`, `src/config/support.ts`; Staff: ask the clinic admin).
  Reminder emails keep being sent. The SuperAdmin sees ended and ending clinics on the dashboard.
- "Ending soon" emails to the clinic's Admins, 48 and 24 hours before it becomes read-only (`ENDING_EMAIL_HOURS`;
  read-only starts at 00:00 UTC the day after the last covered day, `readOnlyFrom`), for trials and paid periods:
  `GET /api/cron/subscription-reminders` (hourly), `sendSubscriptionEndingEmails`. Each step is claimed on the
  clinic (`Clinic.ending_email_for` + `ending_email_hours`, a conditional update), so it is sent once; a late run
  sends only the latest step; a new end date (renewal) starts over. These columns are left out of `ClinicModel`.
- Payments, removals, trial and storage-limit changes go to the activity log.
- The Billing page (`PATHS.platform.billing`, `GET /api/platform/billing`) lists every clinic by state; its tab
  filters run in SQL (`BillingRepository.clinicsPage`) with the same rules as `subscriptionStatus`: change both together.

### Clinic usage (SuperAdmin)
- `User.last_sign_in_at` is set on every successful sign-in (`authorize` in `src/lib/auth.ts`; never blocks it).
- `clinicHealth` (`src/lib/clinic-health.ts`): never_used = no patient and no appointment yet; active = a sign-in,
  patient or appointment within `QUIET_AFTER_DAYS`; quiet otherwise. Facts come from grouped queries per clinic
  (`UsageRepository.allClinics`); the Usage page filters them in memory and still sends one page.

### Dates, times and appointments

- Instants are stored in UTC; what "today" and "09:00" mean comes from `Clinic.timezone` (IANA),
  read via `loadMyAccess().clinic.timezone`. Never use the server's zone (`new Date().getHours()`,
  `toLocaleDateString()` without `timeZone`): production runs in UTC.
- Use `src/lib/time-zone.ts` (`zonedTimeToUtc`, `zonedParts`, `todayIn`, `formatTime`, ...);
  calendar placement math is in `src/lib/calendar-layout.ts`.
- Appointment APIs accept instants with an offset (`z.iso.datetime({ offset: true })`). The patient
  and staff member must belong to the appointment's clinic (`checkAppointmentPeople`); only
  `Scheduled` appointments hold a slot (`checkAppointmentConflict`).
- A `?back=` return path must go through `safeAppointmentsBack` (only `/appointments...`).
- Only **Admins** hold appointments (calendar columns, the form's "With", `checkAppointmentPeople`);
  Staff never do. The calendar opens on the signed-in admin's own column; Staff default to all admins.

### Prisma 8 bulk writes

- `.where(...).delete()` and `.where(...).update()` affect **one** row. For every matching row use
  `.deleteAndCount()` / `.updateAndCount(data)` (or `deleteAll()` / `updateAll()` to get the rows).

---

## 8. Performance

- No new npm dependency without a clear need — prefer a few lines of code
  (e.g. `TopLoader`, native `<dialog>`).
- Keep pages as Server Components; only interactive leaves are
  `"use client"`.
- Use `prefetch={false}` on links repeated per table row.
- Animate with CSS transforms/opacity, not layout properties; avoid
  re-rendering React for animations.
