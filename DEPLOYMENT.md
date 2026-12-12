# Deployment guide

Target stack: **Vercel** (React/Vite SPA), **Render** (Express API), **Supabase** (PostgreSQL + Auth).

Nothing here deploys automatically from this document. Production settings are changed in the Vercel
and Render dashboards by you. Live success is only claimed after the smoke tests at the end pass
against the real URLs.

---

## 1. Supabase (database and auth)

1. Create (or reuse) a Supabase project. Copy **Project URL** and **anon key** from
   *Project Settings → API*.
2. In *SQL Editor → New query*, paste all of [`supabase/schema.sql`](supabase/schema.sql) and run it.
   Use [`supabase/setup-all.sql`](supabase/setup-all.sql) only as the one-shot alternative — do not
   apply both. Do **not** run `supabase/seed.sql` in production.
3. Register the real admin user in the deployed app (or via Supabase Auth), then promote that profile
   in SQL Editor. The signup trigger hard-codes `role = 'user'`, so this step is required:

   ```sql
   update public.incubyte_profiles
      set role = 'admin'
    where email = 'admin@your-domain.com';
   ```

4. Verify the schema in SQL Editor:

   ```sql
   select proname from pg_proc
    where pronamespace = 'public'::regnamespace
      and proname in ('book_tickets','cancel_booking','add_seats',
                      'admin_create_event','admin_update_event',
                      'admin_archive_event','is_admin');
   select email, role from public.incubyte_profiles;
   select count(*) from public.event_listings;
   ```

   Expected: seven function rows, at least one `admin` profile, and a numeric count of active events.
5. Confirm RLS is enabled on `incubyte_profiles`, `event_categories`, `events`, `bookings`, and that
   `authenticated` has select/grant access. Confirm
   `https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json` is reachable.

The backend verifies Supabase JWTs with this JWKS using ES256, issuer
`<SUPABASE_URL>/auth/v1` and audience `authenticated`, then re-reads the role from
`public.incubyte_profiles`. Never trust a role claim from the browser.

---

## 2. Render (backend)

Create **New → Web Service** and connect `muskan-wagh/incubyte-event-ticket-booking-system`.

| Setting | Exact value |
|---|---|
| Branch | `main` |
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm ci && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/health` |
| Auto-Deploy | Yes |
| `NODE_VERSION` | `22.23.5` |
| `NODE_ENV` | `production` |

### Why an earlier build failed

`NODE_ENV=production` makes npm omit devDependencies, so `tsc`, `@types/node` and
`vitest/globals` were absent and TypeScript could not run. The repository now contains
`backend/.npmrc` with `include=dev`, which keeps build tools installed even under Render's
`NODE_ENV=production`. `backend/tsconfig.json` also uses `module`/`moduleResolution` = `node16`
so it remains compatible with newer TypeScript releases.

If you prefer to control this only in Render, set **Build Command** to:

```bash
npm ci --include=dev && npm run build
```

### Render environment variables

| Name | Example value | Public/secret | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` | Public value | Required by the API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `<anon key>` | Public by design | RLS-scoped; still not committed |
| `CORS_ORIGIN` | `https://<app>.vercel.app` | Public | Exact origins, comma-separated |
| `NODE_VERSION` | `22.23.5` | Public | Match local Node |
| `NODE_ENV` | `production` | Public | Set by Render |
| `PORT` | — | — | **Do not set**; Render injects it |
| `SUPABASE_SERVICE_ROLE_KEY` | — | Secret | **Do not set**; unused |
| `TEST_ADMIN_EMAIL` / `TEST_ADMIN_PASSWORD` | — | — | **Do not set** in production |

After the service is live, verify `GET https://<render-service>.onrender.com/health` returns
`200 {"status":"ok","service":"incubyte-events-api"}`.

---

## 3. Vercel (frontend)

Import the same GitHub repository.

| Setting | Exact value |
|---|---|
| Framework Preset | Vite |
| Root Directory | `frontend` |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Production Branch | `main` |
| Node.js Version | 22.x |

[`frontend/vercel.json`](frontend/vercel.json) supplies the framework preset, commands, output
directory, and the SPA rewrite `/(.*) → /index.html` so deep links such as `/events/:id` and
`/admin` work on refresh. Place it in `frontend/` because that is the configured Root Directory.

### Vercel environment variables

| Name | Example value | Public/secret | Notes |
|---|---|---|---|
| `VITE_API_URL` | `https://<render-service>.onrender.com` | **Public** (inlined in JS) | Set for Production and Preview |

`Vite` inlines `VITE_API_URL` at **build time**. After changing it, redeploy. A production build
without it fails with a clear in-app configuration error rather than calling localhost.

The frontend does not call Supabase directly, so it needs no `NEXT_PUBLIC_SUPABASE_*` variables.
Never add a service-role key to Vercel.

---

## 4. CORS

`backend/src/app.ts` uses an exact comma-separated origin allowlist. Set `CORS_ORIGIN` on Render to
your Vercel production URL, plus any preview URLs you want to allow, e.g.:

```
https://incubyte-events.vercel.app,https://incubyte-events-git-main-muskan-wagh.vercel.app
```

Wildcards are not supported by the current code; add exact URLs. `credentials: true` is enabled.

---

## 5. Verifying RPCs and queries in production

The schema defines all RPCs as `SECURITY DEFINER` with a pinned `search_path` and grants them to
`authenticated`. Backend calls use the caller's JWT with PostgREST so RLS remains meaningful.

Run the SQL checks in step 1, then exercise the API with the smoke tests below. If an RPC is
missing, re-run `supabase/schema.sql` in the production SQL Editor.

---

## 6. Smoke tests (run after deployment)

Do not report deployment success until these pass against the live URLs.

1. `GET <render-url>/health` → `200`, `status: ok`.
2. `POST /api/auth/register` with a fresh email → `201`, access token returned.
3. `POST /api/auth/login` → `200`; `GET /api/auth/me` with the token → `200` and correct user.
4. `GET /api/events` and `GET /api/events/search?name=...` → `200`, correct pagination/filters.
5. `POST /api/events/:id/book` with `{"tickets":2}` → `201`, price snapshot, seat count reduced.
6. `POST /api/bookings/:id/cancel` → `200`, status `cancelled`, seats restored.
7. Admin: create event, update event, add seats, archive event → `200`/`201`; same calls as a
   normal user → `403`.
8. Open `https://<vercel-app>/events/<id>` and `/admin` directly → SPA renders, no 404.
9. Browser console has no errors; CORS preflight from the Vercel origin succeeds.

---

## 7. Rollback

- **Frontend:** Vercel → Deployments → select the previous deployment → *Promote to Production*.
- **Backend:** Render → service → Deployments → select a previous successful deploy → *Redeploy*.
- **Database:** restore from a Supabase backup before running any destructive SQL; never drop
  production tables casually.

---

## 8. Security notes

- No secrets are committed: `.env` is ignored, only `.env.example` contains placeholders.
- The Supabase anon key is public by design and RLS-scoped; the service-role key is never used by
  this implementation and must not be added to Vercel or the frontend bundle.
- `npm audit` reports one high-severity advisory in `zod` (`<4.6.6`, fix requires zod 4). Review
  and upgrade deliberately after testing; do not blindly `npm audit fix --force`.
