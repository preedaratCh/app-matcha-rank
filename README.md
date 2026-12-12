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

Create a Supabase project, run the migration (`npx supabase link` then `npx supabase db push`), set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_SITE_URL` on the host, and deploy the Next.js app. Turn on email confirmation in Supabase Auth for production.
