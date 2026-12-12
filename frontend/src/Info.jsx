import React, { useEffect, useState } from "react";
import { formatDuration } from "./helpers";
import { ModeButtons, ModeCards, ModeLinks, ModeRadios } from "./ModePicker";

function Info(props) {
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setDuration(Date.now() - props.startTime), 1000);
    return () => clearInterval(interval);
  }, [props.startTime]);

  return (
    <div id="info">
      <h1>Pro Set</h1>
      <p>
        <strong>Goal</strong>: Find a set of cards with an even number of each
        {props.mode === "bw" ? "" : " color"} dot.
      </p>
      <p>Game Duration: {formatDuration(duration)}</p>
      <p>High Scores:</p>
      <ol>
        {props.highScores.map((s) => (
          <li key={s}>{formatDuration(s)}</li>
        ))}
      </ol>
      <div className="modes">
        <ModeLinks mode={props.mode} setMode={props.setMode} />
        <ModeButtons mode={props.mode} setMode={props.setMode} />
        <ModeCards mode={props.mode} setMode={props.setMode} />
        <ModeRadios mode={props.mode} setMode={props.setMode} />
      </div>
      <div className="actions">
        <button className="solve" onClick={props.solve}>
          Show me a set
        </button>
        <button className="solve" onClick={props.newGame}>
          New game
        </button>
      </div>
    </div>
  );
}

export default Info;
