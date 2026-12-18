# AGENTS.md — Lobby (esports community app)

Lobby is an esports community app: sessions with RSVP and waitlists, setups pledged, stations, brackets, Elo ratings, QR-scanned Passport stamps, friends, and teams.

## Status
- The Next.js App Router prototype opens on mobile login frame 19. Explore demo opens the player, organizer, and team flows with local demo state. MVP features are specified in the FSD.
- The spec is in `fsd/Lobby FSD v0.5.docx` (full, 56 pages) and `fsd/Lobby FSD v0.5 (Condensed).docx` (29 pages). Read the full FSD first.
- Section 10 of the FSD lists OI-01 through OI-08. OI-01 is resolved. OI-02 (course code), OI-03 (developer roles), OI-07 (score confirmation timing), and OI-08 (setup pledges and waitlist priority) are among the open items.

- Signed-in sessions use Supabase and /api/lobby. See DEPLOY.md for configuration and pilot limits. Keep demo data isolated.

## Stack
- Next.js PWA
- Supabase (Postgres, auth, storage)
- Deployment target is Vercel

## Design
- Source of truth: Figma file `bpRbSe00RjvHacr3arcsHg` ("Lobby — Wireframes"). Includes a functional prototype with login, most played, friends, team creation, TO setup, and a website version.
- Wordmark: Clash Display.
- Palette: background #000000 (charcoal black as the main colour), surface #171717, line #474747, line-strong #6B6B66, ink/cream #E0E0CE, muted #8F8F84, primary #F2AF29, accent #AD343E.
- Spline 3D stamps (Weekly #12 LAN night, Summit Cup valley) are the interactive UI elements. Spline scene is not in this folder; it is in the user's Spline account.

## Scope
- MVP: 40 requirements (includes Teams, FR-48 to FR-54).
- Stretch: 14 requirements (includes live friend status, FR-43).

## Working rules
- Keep the FSD and the code in sync; update the FSD when scope changes.
- Don't invent developer role assignments or the course code.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
