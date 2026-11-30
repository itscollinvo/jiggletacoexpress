# Jyrinx

[Jyrinx](https://jyrinx.xyz) is a personal portfolio and blog with project write-ups, GitHub activity, a Spotify now-playing display, and an interactive climbing wall. It runs on Next.js App Router and React, with Drizzle ORM and Neon Postgres for content storage.

## Local development

Install dependencies with `npm ci`. Create a Neon development database and put its connection strings in `.env.local`. Use the pooled URL for `DATABASE_URL` and the direct URL for `DATABASE_URL_UNPOOLED`. Set `AUTH_SECRET` to a randomly generated secret for session signing.

```sh
npm run db:migrate
npm run dev
```

Open [localhost:3000](http://localhost:3000). To populate a disposable database with example projects, run `npm run db:seed`. This replaces existing project records.

## Admin and integrations

- To bootstrap an admin, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env.local`, run `npm run admin:setup`, then remove both values. Running setup again resets that account's password.
- The GitHub section reads `GITHUB_TOKEN` and `GITHUB_USERNAME`. Configure the token in each deployment environment where activity should appear.
- Spotify uses `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, and `SPOTIFY_REDIRECT_URI`. Register the callback path `/api/spotify/auth/callback` for the target origin in the Spotify app.
- Vault access uses `VAULT_ACCESS_CODE`. Vercel Blob uploads use `BLOB_READ_WRITE_TOKEN`.
- Distributed rate limiting uses `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, or the corresponding `KV_REST_API_URL` and `KV_REST_API_TOKEN`.

## Checks and schema changes

Run `npm run lint` and `npm run typecheck` before opening a pull request. Use `npm run build` to create a production build and `npm start` to serve it locally.

Edit the database schema under `src/lib/db`, generate a migration with `npm run db:generate`, and inspect the SQL in `drizzle/` before applying it with `npm run db:migrate`. Feature plans live in [docs/plans](docs/plans).
