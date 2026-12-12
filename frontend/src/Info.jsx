import React, { useEffect, useState } from "react";
import { formatDuration, secondsLeft } from "./helpers";
import ModePicker from "./ModePicker";
import { Lightbulb, Restart } from "./Icons";

function Info(props) {
  // Tick once a second; also refresh right away when the timer or the hint
  // cooldown restarts, so neither shows a stale value.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const interval = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
    };
  }, [props.startTime, props.hintReadyAt]);

  const duration = now - props.startTime;
  const hintWait = secondsLeft(props.hintReadyAt, now);

  return (
    <div id="info">
      <h1>Pro Set</h1>
      <p>
        <strong>Goal</strong>: Find a set of cards with an even number of each
        {props.mode === "bw" ? "" : " color"} dot.
      </p>
      <p>
        <strong>Time</strong>: {formatDuration(duration)}
      </p>
      <p>
        <strong>Best Times</strong>:
      </p>
      <ol>
        {props.highScores.map((s) => (
          <li key={s}>{formatDuration(s)}</li>
        ))}
      </ol>
      <ModePicker mode={props.mode} setMode={props.setMode} />
      <div className="actions">
        <button className="solve" onClick={props.solve} disabled={hintWait > 0}>
          <Lightbulb />
          Show me a set{hintWait > 0 && ` (${hintWait})`}
        </button>
        <button className="solve" onClick={props.newGame}>
          <Restart />
          Start a new game
        </button>
      </div>
    </div>
  );
}

export default Info;
