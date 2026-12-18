# Deploy Lobby on Vercel

Explore demo works without credentials. Signing in uses Supabase and starts with an empty community. Demo records stay separate.

## Configure a Supabase project

1. The connected production project already has the [migrations](supabase/migrations). For a fresh empty project, link it with the Supabase CLI and preview with `npx supabase db push --dry-run --remote` before applying. Review config.toml and run `npx supabase config diff` before pushing settings. The core migration creates the server-only state table and the public lobby-media bucket. Uploaded JPEGs and PNGs up to 5 MB are public. Never upload sensitive documents.
2. Enable email sign-in and confirmation. Set an eight-character minimum password. Configure production SMTP before inviting users.
3. In Auth URL Configuration, set Site URL to your production HTTPS origin and allow the exact home and recovery URLs, for example `https://example.com/` and `https://example.com/?recovery=1`. Add the corresponding localhost URLs for local development. Open verification and recovery links in the same browser that requested them for PKCE.
4. For Google login, configure the Google provider with the client ID and secret and register the callback URL shown by Supabase in Google Cloud.

## Configure the app

Import [omaiow/lobby](https://github.com/omaiow/lobby) into Vercel using the Next.js preset, repository root and Node 24. Add the following variables before building. For local development copy .env.example to .env.local and run npm ci and npm run dev.

| Variable | Value |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Project API URL |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Publishable key |
| SUPABASE_SECRET_KEY | Server-only Supabase secret key. SUPABASE_SERVICE_ROLE_KEY is the legacy fallback |
| QR_SIGNING_SECRET | Independent server-only random secret. Generate with `node -p "require('node:crypto').randomBytes(32).toString('hex')"` |

Keep secrets out of Git, browser variables and logs. Use a separate Supabase project and secrets for previews. Redeploy after changing variables. Verify the deployed domain matches the Auth URLs.

## Smoke test before inviting players

- Run npm test and npm run build. Verify signup, email confirmation, Google login, password reset and sign-out on the deployed origin.
- Create a club and an event with one seat. Use two other accounts to RSVP and waitlist. Confirm the private room stays hidden for the waiting player until cancellation promotes them. Reload both accounts.
- Test a profile upload, camera access over HTTPS, QR expiry, stamp collection and organizer permissions from separate devices.

## Pilot limits

The API verifies the bearer token and applies access rules before returning each user's view. One JSONB row stores shared state with revision checks and retries. This suits small pilots. Before scaling, split data into indexed tables, load-test contention, add abuse controls and measure polling costs. Realtime publishes only the change counter to signed-in clients. Active session pages poll roughly every 1.5 seconds, other pages every seven seconds. The server-only lobby-reminders Edge Function can also run on demand via an authorized service-role POST. No schedule is installed. Reminders and overdue stamp awards run on sync, so they can be delayed when nobody is online. Payment status is an organizer record only. Verify rights to demo artwork and avatars before public launch.
