# Manufacturing Process

Chemical Manufacturing Intelligence & Process Development platform.
See `ARCHITECTURE.md` for the design and `supabase/migrations/` for the database.

## Status

| Module | Status |
|---|---|
| Login (single admin account), protected routes, change password | Implemented — see verification notes in the project chat |
| Dashboard (cards, history, search) | Implemented |
| New Search form + private file uploads (4 MB total per submission) | Implemented |
| Everything else in `ARCHITECTURE.md` | Not started |

## Environment variables (set in Vercel, never commit)

See `.env.example`. `SUPABASE_SERVICE_ROLE_KEY` and `OPENAI_API_KEY` are server-only.

## Run locally

```
npm install
cp .env.example .env.local   # fill in values
npm run dev
```
