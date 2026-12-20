import type { ReactNode } from "react";
import { featuredGames, gameLabel, games } from "./catalog";

export const tabs = ["Discover", "My sessions", "Friends", "Rankings", "Profile"] as const;
const navIcons = ["compass", "calendar", "friends", "trophy", "profile"];
const sortedGames = [...games].sort((a, b) => a.localeCompare(b, "en"));

export function GameFilters({
  game,
  onGame,
  formats = false,
}: {
  game: string;
  onGame: (game: string) => void;
  formats?: boolean;
}) {
  const active = games.includes(game) && !featuredGames.includes(game);
  const quickFilters = formats ? [...featuredGames, "In-person", "Online"] : featuredGames;
  return (
    <div className="filter-strip" role="group" aria-label="Filter by game">
      <button type="button" aria-pressed={!game} onClick={() => onGame("")}>
        All games
      </button>
      <label className="game-menu" data-active={active}>
        {active ? gameLabel(game) : "More games"} <span aria-hidden="true">⌄</span>
        <select
          aria-label="Choose from all games"
          value={games.includes(game) ? game : ""}
          onChange={(event) => onGame(event.target.value)}
        >
          <option value="">All games</option>
          {sortedGames.map((title) => (
            <option key={title}>{title}</option>
          ))}
        </select>
      </label>
      {quickFilters.map((title) => (
        <button key={title} type="button" aria-pressed={game === title} onClick={() => onGame(title)}>
          {gameLabel(title)}
        </button>
      ))}
    </div>
  );
}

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
      <GameFilters
        game={game === "All games" ? "" : game}
        onGame={(value) => onGame(value || "All games")}
        formats
      />
    </>
  );
}
