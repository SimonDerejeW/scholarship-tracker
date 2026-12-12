# Scholarship Tracker

A shared tracker for a small circle of friends applying to master's Programmes and Scholarships. See [`GLOSSARY.md`](GLOSSARY.md) for vocabulary and [`docs/adr/`](docs/adr/) for decisions.

Next.js + TypeScript, Postgres via Drizzle, Better Auth with Google sign-in (ADR 0002).

## Run locally

Prerequisites: Node 24+, and either Docker or any Postgres you can point `DATABASE_URL` at.

One-time setup:

```sh
npm install
cp .env.example .env   # then fill in the values (see below)
docker compose up -d   # local Postgres matching the default DATABASE_URL
```

Then, every time:

```sh
npm run dev
```

This applies any pending migrations, then starts the app on http://localhost:3000.

## Environment variables

All are required; `.env.example` documents each one.

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `ADMIN_EMAIL` | The Admin's email; this person can always sign in (ADR 0004) |
| `BETTER_AUTH_SECRET` | Random secret for signing sessions: `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | The app's public URL, e.g. `http://localhost:3000` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth client credentials |

### Google OAuth credentials (a human step)

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**.
2. Add the authorised redirect URI `${BETTER_AUTH_URL}/api/auth/callback/google`, e.g. `http://localhost:3000/api/auth/callback/google`.
3. Copy the client ID and secret into `.env`.

Signing in with `ADMIN_EMAIL` lands on Upcoming; any other Google account sees the "not invited" page.

## Deploying

Production runs on Vercel's free Hobby plan with Neon's free Postgres, added through the Vercel Marketplace. Nothing should ask for a card. Don't buy a domain, upgrade to Pro, or pick a paid Neon plan.

- **Migrations:** production builds run `npm run db:migrate` before `next build`. Migrations use `DATABASE_URL_UNPOOLED` (set by the Neon integration) when present, else `DATABASE_URL`.
- **Environment variables** (Production scope in Vercel):
  - `DATABASE_URL` and `DATABASE_URL_UNPOOLED`: set by the Neon integration.
  - `ADMIN_EMAIL`.
  - `BETTER_AUTH_SECRET`: a new value, not the local one.
  - `BETTER_AUTH_URL`: the production URL, e.g. `https://scholarship-tracker.vercel.app`.
  - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
- **Google Cloud Console:** add `${BETTER_AUTH_URL}/api/auth/callback/google` for the production URL as a second redirect URI. Then publish the OAuth consent screen ("In production"): in "Testing" mode, Google blocks every account not listed as a test user. Only email and profile are requested, so no Google verification is needed. The Allowlist still decides who gets in.
- **Preview deployments are skipped.** In Vercel, Settings → Build and Deployment → Ignored Build Step is set to "Only build production", so PRs show the Vercel build as skipped rather than failed. Previews would have no env vars (all are Production-scoped) and couldn't sign in anyway, since `BETTER_AUTH_URL` points at production. Don't put an `ignoreCommand` in `vercel.json`: it overrides that setting, and one checking `$VERCEL_ENV` skipped production builds too. Run `npm test`, `npm run typecheck` and `npm run lint` locally instead.

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md): the agent workflow (mattpocock-skills and Impeccable), UI and code rules, and the checks to run before a PR.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Migrate the database, then start the dev server |
| `npm test` | Run the core-module tests (in-process Postgres via PGlite; no setup needed) |
| `npm run typecheck` | Generate route types and type-check |
| `npm run lint` | Lint |
| `npm run db:generate` | Generate a migration after changing `src/core/schema.ts` |
| `npm run db:migrate` | Apply pending migrations to `DATABASE_URL` |

## Layout

- `src/core/`: the core module. Every rule lives here, and it is the only code that talks to the database. Tests exercise its public operations against a real Postgres (PGlite), each test starting from a clean, migrated database (`src/core/testing/harness.ts`).
- `src/server/`: thin adapters wiring the core module, Better Auth and the session into Next.js.
- `src/app/`: pages. Everything except `/sign-in` and `/not-invited` requires a session.
- `drizzle/`: versioned SQL migrations.
