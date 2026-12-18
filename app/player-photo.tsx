// Stable across views and reloads. Source credits are in AVATARS.md.
const accounts = new Set([
  "shaun", "kai", "migs", "bea", "rj", "paolo", "jun", "ally",
  "tonio", "cris", "lance", "gab", "mae", "dom", "nico",
]);

export function PlayerPhoto({ name }: { name: string }) {
  const account = name.toLowerCase().replace(/ \(you\)$/, "");
  if (!accounts.has(account)) {
    return <img src="/lobby/ui/profile.svg" alt="" width={18} height={18} />;
  }
  return <img className="player-photo" src={`/lobby/avatars/${account}.jpg`} alt="" />;
}
