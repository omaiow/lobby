# Lobby

Lobby helps gaming communities organize local and online sessions. Players can find events, RSVP, join a waitlist, and collect stamps in their Passport. Organizers can manage check-ins, assign stations, run brackets, and confirm scores.

[Open Lobby](https://lobby-puce.vercel.app) and choose **Explore demo** to try it without an account. Demo changes stay in memory and reset on reload. The demo includes a mobile and desktop layout switch. Sign in to save your communities, teams, and sessions with Supabase.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). For signed-in features, follow the [Supabase and Vercel setup](DEPLOY.md).

Run `npm test` to check the app rules and `npm run build` to verify the production build.

## Project guide

- [How Lobby works](CODE_GUIDE.md) follows an RSVP from a button click to the database and explains where to edit each feature.
- [Lobby wireframes](https://www.figma.com/design/bpRbSe00RjvHacr3arcsHg) cover phone and desktop layouts.
- [Demo avatar credits](AVATARS.md) list the sources for sample profile photos.

## Fighting game catalog

The [Steam additions](app/steam-fighters.ts) are a curated selection from [Steam Fighting category](https://store.steampowered.com/tags/en/Fighting/). Lobby bundles the list locally, so choosing a game requires no Steam account or API request. Each entry stores the title, short label, and Steam app ID.

The header and library hero images in `public/lobby/steam` come from the respective Steam store listings. Look up a title at `https://store.steampowered.com/app/<appId>/`. Artwork belongs to its respective rights holders.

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
