# Matcha Rank

Social matcha reviews: post a cup or a powder, rank your own S–D tier list and Top 3 / Top 5, and share 9:16, 3:4 or 4:5 cards to IG, Lemon8, LINE and X.

Next.js 16 (App Router) + Supabase (Postgres, Auth, Storage, RLS).

## Run locally

Needs Node 20+ and Docker (OrbStack or Docker Desktop).

```bash
npm install
npm run db:start      # starts the local Supabase stack (first run pulls images)
npm run db:reset      # applies supabase/migrations
npm run seed          # demo users and reviews, local only
cp .env.example .env.local   # then fill in the URL and anon key from: npx supabase status
npm run dev
```

Open http://localhost:3000. Studio is at http://localhost:54323.

The seed script prints the demo login. Its password is in `scripts/seed.mjs`, and the script refuses to run against a non-local Supabase.

## Layout

| Path | What |
| --- | --- |
| `supabase/migrations/` | Tables, views (`review_feed`, `place_rankings`, `profile_stats`), RLS, storage bucket |
| `src/lib/data.ts` | All reads and writes from the browser, under RLS |
| `src/lib/server.ts` | Sessionless public read for metadata and OG images |
| `src/lib/shareCard.ts` | Canvas share cards (formats × themes) |
| `src/lib/cup.ts` | Drawn SVG cups per drink type |
| `src/app/r/[id]/` | Shareable review page with Open Graph image |
| `src/assets/og-fonts/` | TTF copies of Mali and IBM Plex Sans Thai (OFL) for the OG image |

## Deploy

`.github/workflows/ci-cd.yml` runs lint, types and a build on every pull request and push. A push to `main` that passes is then deployed to https://matcha-rank.preedarat-c.com by `scripts/deploy-hostinger.sh`, which has Hostinger build the commit and waits until that commit is live. **Each deploy overwrites the contents of that website.**

One-time setup:

1. Create a Supabase project and run the migration: `npx supabase link`, then `npx supabase db push`. Migrations are not part of the pipeline, so repeat `db push` when you add one.
2. In Supabase Auth, set the Site URL to `https://matcha-rank.preedarat-c.com` and turn on email confirmation.
3. In the GitHub repository, under Settings → Secrets and variables → Actions, add:

| Kind | Name | Value |
| --- | --- | --- |
| Secret | `HOSTINGER_API_TOKEN` | API token from Hostinger hPanel |
| Variable | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| Variable | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon or publishable key, never the service role key |

To deploy again without a new commit, use Run workflow on the Actions tab.
