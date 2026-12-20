# How Lobby works

Start with one question. When you press **RSVP**, how does Lobby remember your spot?

Lobby is a Next.js app. React components draw the screens. TypeScript functions decide what a player can do. Supabase handles accounts and stores shared data. The demo runs the same screens and rules with temporary data in your browser.

## Run it on your computer

Use Node.js 24. Open PowerShell in the folder containing `package.json`. Run `npm ci` once on a fresh checkout, then `npm run dev`. Open [localhost:3000](http://localhost:3000) and choose **Explore demo**. Stop the server with Ctrl+C.

Use the demo while learning. Refreshing the page resets its sample data. For real accounts, follow [the Supabase setup](DEPLOY.md). Keep credentials in the ignored environment file. Never put server secrets in browser code or variables starting with `NEXT_PUBLIC_`.

## Read the code in this order

1. [app/page.tsx](app/page.tsx) is the front door. Search for `Home`. It checks whether sign-in is ready and chooses the loader, login form, demo, or signed-in app. Only the demo gets a layout switch. The main app loads on demand through `dynamic`.
2. [app/live-lobby.tsx](app/live-lobby.tsx) contains `LiveLobby`. Search for `switch` inside `content`. The part of the URL after `#` selects a screen. For example, `#Session/event2` selects the session with ID `event2` in the demo. The browser stays on the same Next.js page.
3. [app/live-types.ts](app/live-types.ts) describes the data. A `LiveSession` is one event. `LiveState` holds the app data. A `LiveAction` describes a requested change. The server still has to check the request because a browser can send arbitrary values.
4. [app/live-state.ts](app/live-state.ts) holds the shared rules. Search for `applyAction` to see how changes work, `settle` for time-based updates, and `visibleState` for what each player can see.

## Trace one RSVP

1. In the demo, open **Tekken Tuesdays** from Discover. You can also open [the session directly](http://localhost:3000/#Session/event2) by setting the hash after entering the demo.
2. Find `function Detail` in [live-lobby.tsx](app/live-lobby.tsx). Search for `type: "rsvp"`. The button sends an action with the session ID. The component reads the current player's entry from the RSVP list to decide which button to show.
3. Follow `send` into `request` in the same file. Demo requests go to [demo.ts](app/demo.ts). Signed-in changes go to [POST /api/lobby](app/api/lobby/route.ts). The server verifies the player's identity and reads the current state from Supabase.
4. Search for `a.type === "rsvp"` in [live-state.ts](app/live-state.ts). This is where Lobby checks capacity and assigns a spot or a waitlist entry. Both modes use this code.
5. In production the server saves the change only if the stored revision still matches the one it read. A revision is a version number. If two players try to take the last spot, the server can retry the second request against the updated list.
6. React receives the updated state and redraws the screen. Check the count and **Cancel RSVP** button, then cancel to reverse the change. Read [tests/live.test.ts](tests/live.test.ts) to see how the rules are checked without clicking through the UI.

## Where to make changes

| Goal | Start here |
| --- | --- |
| Change the loader or retry screen | [lobby-loading.tsx](app/lobby-loading.tsx) and [lobby-loading.css](app/lobby-loading.css) |
| Adjust colors, fonts, or shared focus styles | [globals.css](app/globals.css) and [polish.css](app/polish.css) |
| Change demo communities or sample events | [demo.ts](app/demo.ts) |
| Add a game or update its art | [catalog.ts](app/catalog.ts) and [public/lobby](public/lobby) |
| Change the Passport or peeling interaction | [live-profile.tsx](app/live-profile.tsx) and [stamp.tsx](app/stamp.tsx) |
| Change friends or teams | [live-social.tsx](app/live-social.tsx) for the UI and [social-live.ts](app/social-live.ts) for rules |
| Change stations, brackets, or scores | [live-competition.tsx](app/live-competition.tsx) and [competition.ts](app/competition.ts) |
| Change image cropping or uploads | [crop-input.tsx](app/crop-input.tsx), [image-crop.tsx](app/image-crop.tsx), and [auth-upload.ts](app/auth-upload.ts) |

The older [prototype.tsx](app/prototype.tsx) is a reference. Check the imports in `page.tsx` before editing a screen. The current demo and signed-in app both render `LiveLobby`.

## First exercise

In `lobby-loading.css`, find `.load-dots span`. Change the pulse duration from `1.5s` to `2s`. Reload with browser network throttling enabled to see the loader for longer. Restore the original duration afterward. The stamp stays still because only the dots have an animation. Reduced motion disables that animation.

## Before you ship

- Run `npm test` for the game and session rules. Run `npm run build` for the production build and TypeScript checks.
- Check the affected screen at phone and desktop widths. Try keyboard navigation, empty data, and long names. Compare the same records in both modes when possible.
- Run `git status --short` and `git diff`. Stage only the files you meant to change. A commit saves a local snapshot. Pushing to `main` triggers the Vercel production deployment.
