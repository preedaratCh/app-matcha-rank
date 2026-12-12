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

## Sign-in

People sign in with LINE, Google or Facebook; there is no sign-up form. Create an app with each provider, give it this callback address, and set its two values:

| Provider | Where | Callback address | Variables |
| --- | --- | --- | --- |
| LINE | developers.line.biz → LINE Login channel | `<site>/api/oauth/line/callback` | `LINE_CLIENT_ID` (Channel ID), `LINE_CLIENT_SECRET` |
| Google | console.cloud.google.com → Clients → Web application | `<site>/api/oauth/google/callback` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Facebook | developers.facebook.com → Facebook Login | `<site>/api/oauth/facebook/callback` | `FACEBOOK_CLIENT_ID` (App ID), `FACEBOOK_CLIENT_SECRET` |

`<site>` is `http://localhost:3000` locally and `https://matcha-rank.preedarat-c.com` live. Local values go in `.env.local`; live ones go in the site's environment variables in hPanel. The live site shows only the providers that are set up.

### Inside LINE (LIFF)

Opened through its LIFF link, the site signs people in as their LINE account without asking. To set it up:

1. On the same LINE Login channel as above, open the LIFF tab and add an app: size Full, endpoint URL `<site>` with no path, scope `profile`.
2. Set `LIFF_ID` to the LIFF ID it shows (like `1234567890-AbcdEfgh`), next to the two `LINE_` values.
3. Share `https://liff.line.me/<LIFF ID>`. Add a path to open a page directly, such as `https://liff.line.me/<LIFF ID>/ranking`.

The app must be on the same channel: tokens issued to any other channel are refused. LINE requires https, so testing on a phone needs the live site or an https tunnel.

`PASSWORD_LOGIN=1` turns on email and password sign-in for the tests and, in development only, the demo account button. Never set it on the live site.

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

One-time setup: create an API token in Hostinger hPanel and add it in the GitHub repository, under Settings → Secrets and variables → Actions → Secrets, as `HOSTINGER_API_TOKEN`.

The first deploy also creates the MySQL database. Hostinger generates its password and stores the connection in the site's environment variables (`DB_NAME` and so on), and the app creates its tables. Do not delete those variables: the next deploy would set up a new, empty database.

Photos are stored in the database, so one database backup covers everything.

To deploy again without a new commit, use Run workflow on the Actions tab.
