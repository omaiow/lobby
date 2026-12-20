import test from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { join } from "node:path";
import { games, gameLabel, gameArt, gameBanners, matchesGame } from "../app/catalog";
import { applyAction, emptyState } from "../app/live-state";

test("every selectable game has a distinct name, short label and local artwork", () => {
  assert.equal(new Set(games).size, games.length);
  assert.equal(new Set(games.map(gameLabel)).size, games.length);
  for (const game of games) {
    for (const file of [gameArt[game], gameBanners[game]]) {
      assert.ok(file, game);
      assert.ok(statSync(join("public", "lobby", file)).size > 0, file);
    }
  }
});

test("game search accepts common abbreviations, alternate spacing and unaccented titles", () => {
  for (const [query, label] of [["dbfz", "DBFZ"], ["type lumina", "MBTL"], ["tokon", "Tōkon"], ["KOF2002", "KOF 2002 UM"]]) {
    assert.deepEqual(games.filter((game) => matchesGame(game, query)).map(gameLabel), [label]);
  }
});

test("profiles and communities accept the complete catalog using canonical titles", () => {
  const state = emptyState();
  const uid = crypto.randomUUID();
  applyAction(state, uid, { type: "profile", name: "Player", region: "Manila", games, handles: {} });
  applyAction(state, uid, {
    type: "club", name: "Open Arcade", games, description: "", location: "Manila", approval: false,
  });
  assert.deepEqual(state.profiles[uid].games, games);
  assert.deepEqual(state.clubs[0].games, games);
});
