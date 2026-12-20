import { useState } from "react";
import { games, gameLabel, matchesGame } from "./catalog";
import "./game-picker.css";

type Props = {
  label: string;
  selected: string[];
  onChange: (games: string[]) => void;
};

export function GamePicker({ label, selected, onChange }: Props) {
  const [query, setQuery] = useState("");
  const results = games.filter((game) => matchesGame(game, query));
  function toggle(game: string) {
    onChange(selected.includes(game) ? selected.filter((item) => item !== game) : [...selected, game]);
  }

  return (
    <div className="game-picker" role="group" aria-label={label}>
      <strong>{label}</strong>
      <input
        type="search"
        aria-label="Find a game"
        placeholder="Search by title or abbreviation"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
      />
      <small role="status">
        {selected.length} selected · {results.length ? results.length + " shown" : "No matching games"}
      </small>
      <div className="game-options" key={query}>
        {results.map((game) => (
          <button
            type="button"
            key={game}
            aria-pressed={selected.includes(game)}
            title={game}
            onClick={() => toggle(game)}
          >
            {game}
            {gameLabel(game) !== game && <span>{gameLabel(game)}</span>}
          </button>
        ))}
      </div>
      {selected.length > 0 && (
        <div className="row">
          {selected.map((game) => (
            <button key={game} type="button" aria-label={"Remove " + game} onClick={() => toggle(game)}>
              {gameLabel(game)} ×
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
