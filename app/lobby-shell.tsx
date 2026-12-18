import type { ReactNode } from "react";
import { melee, mlbb, fighterGames, gameLabel } from "./catalog";

export const tabs = ["Discover", "My sessions", "Friends", "Rankings", "Profile"] as const;
const navIcons = ["compass", "calendar", "friends", "trophy", "profile"];
const gameFilters = [
  "All games",
  melee,
  "Tekken 8",
  mlbb,
  "Valorant",
  "Street Fighter 6",
  "Counter-Strike 2",
  ...fighterGames,
  "In-person",
  "Online",
];
export function LobbyNav({
  active,
  select,
  create,
  account,
}: {
  active: string;
  select: (tab: (typeof tabs)[number]) => void;
  create: () => void;
  account: ReactNode;
}) {
  return (
    <nav className="prototype-nav" aria-label="Main navigation">
      <strong className="nav-wordmark">Lobby</strong>
      {tabs.map((tab, i) => (
        <button
          type="button"
          key={tab}
          aria-current={active === tab ? "page" : undefined}
          onClick={() => select(tab)}
        >
          <img src={"/lobby/ui/" + navIcons[i] + ".svg"} width={22} height={22} alt="" />
          {tab === "My sessions" ? "Sessions" : tab}
        </button>
      ))}
      <button className="nav-create" type="button" onClick={create}>
        Create session
      </button>
      {account}
    </nav>
  );
}
export function DiscoverTop({
  web,
  region,
  query,
  onQuery,
  game,
  onGame,
  actions,
}: {
  web: boolean;
  region: string;
  query: string;
  onQuery: (s: string) => void;
  game: string;
  onGame: (s: string) => void;
  actions: ReactNode;
}) {
  return (
    <>
      <div className="discover-top">
        <div className="discover-heading discover-web-title">
          {web && <h1>Discover</h1>}
          <p>Sessions and communities{region ? " near " + region : ""}</p>
        </div>
        <label className="prototype-search">
          <span className="visually-hidden">Search games, communities, sessions</span>
          <input
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Search games, clubs, sessions"
          />
        </label>
        {web && actions}
      </div>
      <div className="filter-strip" aria-label="Filter by game">
        {gameFilters.map((g) => (
          <button key={g} type="button" aria-pressed={game === g} onClick={() => onGame(g)}>
            {gameLabel(g)}
          </button>
        ))}
      </div>
    </>
  );
}
