# Lobby handoff

- [How Lobby works](CODE_GUIDE.md) walks through the screens, a real RSVP, and where to make changes.
- `fsd/` (local handoff documents): the FSD in Word (full and condensed), the original proposal, and a Markdown export of the full FSD if one was produced.
- Figma: https://www.figma.com/design/bpRbSe00RjvHacr3arcsHg (Lobby — Wireframes)
- Spline: the "Lobby" file in your Spline account (not included here; export from Spline if you need the scene file).

- [Profile picture sources](AVATARS.md) for the demo accounts.

## Local development

Use Node.js 24 and npm.

```powershell
npm ci
npm run dev
```

Open http://localhost:3000. Run `npm run build` to verify the production build.

Select **Explore demo** on the login screen to try the prototype without an account.
Use **Switch to Web** or **Switch to Mobile** to preview the desktop and phone layouts without losing your place.
Explore demo keeps its simulated data separate. Sign in to use the Supabase-backed app with persistent clubs, sessions, competitions, friends, teams and stamps. See [deployment and configuration](DEPLOY.md) before signing in. Run `npm test` for the server rules.

## Game artwork

- Tekken 8 by AchillesHerz, https://www.steamgriddb.com/grid/428867
- Street Fighter 6 submitted by RayOm, artwork by sarohangart, https://www.steamgriddb.com/grid/573961
- Counter-Strike 2 by beuuno, https://www.steamgriddb.com/icon/33570

Session banners from SteamGridDB:

- [Tekken 8 by Cody Abode](https://www.steamgriddb.com/hero/98585)
- [Street Fighter 6 uploaded by fycher_](https://www.steamgriddb.com/hero/66962)
- [Counter-Strike 2 by Chief_787](https://www.steamgriddb.com/hero/108740)
- Super Smash Bros. Melee [banner by Grande Dood](https://www.steamgriddb.com/hero/8219) and [thumbnail by HEspoke](https://www.steamgriddb.com/grid/8402)
- Valorant [banner by nickxo](https://www.steamgriddb.com/hero/57551) and [thumbnail by Trent Anthony Francis](https://www.steamgriddb.com/grid/179695)
- Marvel Tōkon: Fighting Souls [banner by MassiveGoods](https://www.steamgriddb.com/hero/169899) and [thumbnail by r_dsgnd](https://www.steamgriddb.com/grid/605435)
- Fatal Fury: City of the Wolves [banner by Joker28CR](https://www.steamgriddb.com/hero/159714) and [thumbnail by Viator_](https://www.steamgriddb.com/grid/481098)
- Guilty Gear: Strive [banner by ralsei](https://www.steamgriddb.com/hero/59831) and [thumbnail by Julgamesh](https://www.steamgriddb.com/grid/115229)
- Granblue Fantasy Versus: Rising [banner by kistral](https://www.steamgriddb.com/hero/112804) and [thumbnail by kistral](https://www.steamgriddb.com/grid/469103)
- Under Night In-Birth II Sys:Celes [banner by Toxxix](https://www.steamgriddb.com/hero/137068) and [thumbnail by Archer27](https://www.steamgriddb.com/grid/723213)
- The King of Fighters XV [banner by rikmin3](https://www.steamgriddb.com/hero/46596) and [thumbnail by The Demon Seated](https://www.steamgriddb.com/grid/420478)

Mobile Legends: Bang Bang by NiffirgkcaJ on SteamGridDB — [grid 403425](https://www.steamgriddb.com/grid/403425) and [hero 97614](https://www.steamgriddb.com/hero/97614).
