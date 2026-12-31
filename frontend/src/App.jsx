import React, { useState, useEffect, useRef } from "react";
import "./App.css";

import Card from "./Card";
import Info from "./Info";
import LastSet from "./LastSet";
import Scoreboard from "./Scoreboard";
import { positions } from "./constants";
import { comparePlayers, findSet, sameCards, togglePresence } from "./helpers";
import { connect } from "./socket";

// After the table changes, "Show me a set" waits this long so it can't be spammed.
const HINT_COOLDOWN_MS = 10_000;

function App() {
  const socket = useRef();
  const [cards, setCards] = useState([]);
  const [selectedCards, setSelectedCardsState] = useState([]);
  // Mirror selection in a ref so near-simultaneous touches each build on the
  // latest selection rather than a stale render's.
  const selectedRef = useRef([]);
  const setSelectedCards = (next) => {
    selectedRef.current = next;
    setSelectedCardsState(next);
  };
  const [players, setPlayers] = useState([]);
  const [lastSet, setLastSet] = useState(null);
  const [name, setName] = useState("");
  const [startTime, setStartTime] = useState(() => Date.now());
  const [highScores, setHighScores] = useState([]);
  const [mode, setMode] = useState("default");
  const [hintReadyAt, setHintReadyAt] = useState(0);
  const cardsRef = useRef([]);

  useEffect(() => {
    const conn = connect({
      onMessage: (data) => {
        switch (data.type) {
          case "refreshGame":
            setSelectedCards([]);
            // Start the hint cooldown when the table changes, but not on the first
            // table we see (joining mid-game shouldn't lock the button).
            if (cardsRef.current.length > 0 && !sameCards(cardsRef.current, data.cards)) {
              setHintReadyAt(Date.now() + HINT_COOLDOWN_MS);
            }
            cardsRef.current = data.cards;
            setCards(data.cards);
            setPlayers(data.players.sort(comparePlayers));
            setLastSet(data.lastSet);
            if (data.startTime) {
              setStartTime(Date.parse(data.startTime));
            }
            break;
          case "refreshHighScores":
            setHighScores(data.highScores);
            break;
          case "initialize":
            setName(data.name);
            setHighScores(data.highScores);
            break;
        }
      },
    });
    socket.current = conn;
    return () => conn.close();
  }, []);

  const guess = (cards) => socket.current.send({ type: "guess", cards });

  function handleClick(card) {
    let newSelectedCards = togglePresence(selectedRef.current, card);
    if (newSelectedCards.length > 0) {
      guess(newSelectedCards);
    }
    setSelectedCards(newSelectedCards);
  }

  // Keep the keydown listener registered once; it always calls the latest handler.
  const handleKey = useRef();
  useEffect(() => {
    handleKey.current = ({ key }) => {
      if (cards[key - 1]) {
        handleClick(cards[key - 1]);
      }
    };
  });
  useEffect(() => {
    const listener = (event) => handleKey.current(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  function newGame() {
    if (window.confirm("Start a new game for everyone?")) {
      socket.current.send({ type: "newGame" });
    }
  }

  async function solve() {
    const solution = await findSet(cards);
    if (!solution) return; // no table yet (e.g. reconnecting)
    setSelectedCards(solution);
    setTimeout(() => guess(solution), 3000);
  }

  return (
    <React.Fragment>
      <Info
        solve={solve}
        startTime={startTime}
        highScores={highScores}
        mode={mode}
        setMode={setMode}
        newGame={newGame}
        hintReadyAt={hintReadyAt}
      />
      <div id="play">
        <div id="table" className={mode === "default" ? undefined : mode}>
          {cards.map((card, index) => {
            if (card === 0) return null;
            return (
              <Card
                key={card /* This makes React re-animate when card is replaced. */}
                value={card}
                position={positions[index]}
                selected={selectedCards.includes(card)}
                handleClick={() => handleClick(card)}
              />
            );
          })}
        </div>
        <LastSet lastSet={lastSet} name={name} mode={mode} />
      </div>
      <Scoreboard players={players} name={name} />
      <footer id="links">
        By{" "}
        <a href="https://evantey.com" target="_blank" rel="noopener noreferrer">
          Evan Tey
        </a>{" "}
        |{" "}
        <a href="https://github.com/evantey14/proset" target="_blank" rel="noopener noreferrer">
          source
        </a>
      </footer>
    </React.Fragment>
  );
}

export default App;
