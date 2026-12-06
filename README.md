# Kibitz

Free, unlimited chess game reviews. Stockfish 19 runs in your browser, so every
review is free and nothing is sent to a server.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000. The engine test page is at `/dev`.

## Cloud sync (optional)

Kibitz works without any account. To let people sign in with their email and sync progress across devices, connect a free Supabase project:

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste everything from `supabase/schema.sql`, and press **Run**. This makes the `kibitz_data` table, locked so each person can only read and write their own row.
3. Under **Authentication > URL Configuration**, add `http://localhost:3000/profile` (and later `https://your-site.vercel.app/profile`) to **Redirect URLs**.
4. Optional: under **Authentication > Email Templates > Magic Link**, add `{{ .Token }}` so the email also contains a 6-digit code people can type in.
5. Copy `.env.example` to `.env.local` and paste your **Project URL** and **publishable key** from **Project Settings > API**.
6. Restart `npm run dev`. The Profile page now shows "Sign in to sync".

On Vercel, add the same two variables under **Settings > Environment Variables** and redeploy.

## Useful commands

- `npm test`: run the tests (move labels, accuracy, coach text)
- `npm run openings`: rebuild `data/openings.json` from the Lichess openings dataset

## Where things are

- `lib/analysis/`: win %, accuracy, move labels, coach explanations, game phases
- `lib/engine/`: talks to Stockfish (in a Web Worker)
- `lib/openings/`: opening names and book moves
- `lib/game/`: PGN parsing
- `tests/`: tests for all of the above

See `CREDITS.md` for licences.
