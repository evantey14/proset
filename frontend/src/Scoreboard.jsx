import React from "react";

function Scoreboard(props) {
  return (
    <div id="scoreboard">
      <h1>Scoreboard</h1>
      {props.players.map((player) => {
        const gain = props.gains[player.name];
        return (
          <p
            key={`${player.name} ${gain?.id}` /* Remount to replay the fade. */}
            style={{ fontWeight: player.name === props.name ? "bold" : "" }}
          >
            {player.name}{" "}
            <span style={{ float: "right" }}>
              {gain && (
                <span className="gain" aria-hidden="true">
                  +{gain.points}
                </span>
              )}
              {player.score}
            </span>
          </p>
        );
      })}
    </div>
  );
}

export default Scoreboard;
