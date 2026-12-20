import { steamFighters } from "./steam-fighters";
import { fighters } from "./fighters";

export const melee = "Super Smash Bros. Melee";
export const mlbb = "Mobile Legends: Bang Bang";
export const fighterGames = fighters.map(({ game }) => game);
export const featuredGames = [
  melee,
  "Tekken 8",
  "Street Fighter 6",
  "Counter-Strike 2",
  "Valorant",
  mlbb,
  ...fighterGames,
];
export const games = [...featuredGames, ...steamFighters.map(({ game }) => game)];
const artwork = [...fighters, ...steamFighters];
const labels = new Map(artwork.map(({ game, label }) => [game, label]));

export const gameLabel = (game: string) =>
  game === melee
    ? "Melee"
    : game === mlbb
      ? "MLBB"
      : (labels.get(game) ?? game);
export const gameArt: Record<string, string> = {
  ...Object.fromEntries(artwork.map(({ game, art }) => [game, art])),
  [melee]: "melee.png",
  [mlbb]: "mlbb.png",
  "Tekken 8": "tekken-8.jpg",
  "Street Fighter 6": "street-fighter-6.jpg",
  "Counter-Strike 2": "counter-strike-2.png",
  Valorant: "valorant.jpg",
};
export const gameBanners: Record<string, string> = {
  ...Object.fromEntries(artwork.map(({ game, banner }) => [game, banner])),
  [melee]: "melee-hero.png",
  [mlbb]: "mlbb-hero.png",
  "Tekken 8": "tekken-8-hero.png",
  "Street Fighter 6": "street-fighter-6-hero.jpg",
  "Counter-Strike 2": "counter-strike-2-hero.png",
  Valorant: "valorant-hero.png",
};

function searchKey(value: string) {
  return value.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export function matchesGame(game: string, query: string) {
  const key = searchKey(query);
  return searchKey(game).includes(key) || searchKey(gameLabel(game)).includes(key);
}
