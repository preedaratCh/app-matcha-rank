# Matcha Rank

Social matcha reviews: post a cup or a powder, rank your own S–D tier list and Top 3 / Top 5, and share 9:16, 3:4 or 4:5 cards to IG, Lemon8, LINE and X.

Next.js 16 (App Router) + MySQL, with the schema defined in code (Drizzle ORM).

## Run locally

Needs Node 22.18+ and Docker (OrbStack or Docker Desktop).

```bash
npm install
cp .env.example .env.local
npm run db:start      # starts a local MySQL on port 3307
npm run seed          # demo users and reviews, local only
npm run dev
```

Open http://localhost:3000. The seed script prints the demo login; its password is in `scripts/seed.mjs`.

`npm test` checks the API, including who may change what, against the running app.

## Changing the database

1. Edit `src/db/schema.ts`.
2. Run `npm run db:generate` and read the SQL it adds to `drizzle/`. Never edit a migration that has been deployed.
3. Commit both. The app applies new migrations the first time it uses the database after a start.

`npm run db:reset` empties the local database.

## Layout

| Path | What |
| --- | --- |
| `src/db/schema.ts` | All tables, defined in code |
| `drizzle/` | SQL migrations generated from the schema |
| `src/server/` | Sign-in, validation, permission checks and queries |
| `src/app/api/` | The HTTP API; every write takes the user from the session |
| `src/lib/data.ts` | API calls from the browser |
| `src/lib/shareCard.ts` | Canvas share cards (formats × themes) |
| `src/lib/cup.ts` | Drawn SVG cups per drink type |
| `src/app/r/[id]/` | Shareable review page with Open Graph image |
| `src/assets/og-fonts/` | TTF copies of Mali and IBM Plex Sans Thai (OFL) for the OG image |

## Deploy

`.github/workflows/ci-cd.yml` runs lint, a build and the API tests on every pull request and push. A push to `main` that passes is then deployed to https://matcha-rank.preedarat-c.com by `scripts/deploy-hostinger.sh`, which has Hostinger build the commit and waits until that commit is live. **Each deploy overwrites the contents of that website.**

One-time setup:

1. In Hostinger hPanel, create a MySQL database and a user for it. Tables are created by the app.
2. In the GitHub repository, under Settings → Secrets and variables → Actions → Secrets, add:

| Secret | Value |
| --- | --- |
| `HOSTINGER_API_TOKEN` | API token from hPanel |
| `DB_NAME` | Full database name, such as `u123456789_matcha` |
| `DB_USER` | Full database user name |
| `DB_PASSWORD` | Password of that user |

The database host defaults to `localhost`. If hPanel shows another one, add it as the variable `DB_HOST`.

Each deploy replaces all environment variables of the site in hPanel with these, so add any new one to `scripts/deploy-hostinger.sh`.

Photos are stored in the database, so one database backup covers everything.

To deploy again without a new commit, use Run workflow on the Actions tab.
