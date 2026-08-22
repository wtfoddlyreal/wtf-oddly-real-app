# WTF Oddly Real V3

Server-backed PWA with:
- Daily mysteries
- Community theories + voting
- Community topic requests + voting
- Email/password accounts via Supabase Auth
- Persistent profiles + streaks via Supabase Postgres
- Guest mode when Supabase is not configured

## Local run
```bash
npm install
npm start
```
Then open http://localhost:8080

## Supabase setup
1. Create a Supabase project.
2. Run `supabase.sql` in SQL Editor.
3. Copy `.env.example` values into your host's environment variables.
4. Use your project's URL, publishable/anon key, and service role key.
5. In Supabase Auth, configure email/password and the Site URL / redirect URL for your app.

Supabase email/password sign-up can require email confirmation depending on project settings.
