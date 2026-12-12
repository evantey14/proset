import React, { useEffect, useState } from "react";
import { formatDuration } from "./helpers";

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
      <label className="mode">
        Mode:{" "}
        <select value={props.mode} onChange={(e) => props.setMode(e.target.value)}>
          <option value="default">Default</option>
          <option value="mono">Monochrome</option>
          <option value="bw">Black &amp; White</option>
        </select>
      </label>
      <button className="solve" onClick={props.solve}>
        Show me a set
      </button>
    </div>
  );
}

export default Info;
