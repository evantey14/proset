import React from "react";

import { Dots } from "./Card";

// Who found the most recent set, and which cards were in it. The container is
// always rendered so screen readers announce changes to it.
function LastSet({ lastSet, name, mode }) {
  return (
    <div id="last-set" className={mode === "default" ? undefined : mode} role="status">
      {lastSet && (
        <React.Fragment>
          <span className="finder">{lastSet.name === name ? "You" : lastSet.name} found</span>
          <span className="last-cards" role="img" aria-label={`${lastSet.cards.length} cards`}>
            {lastSet.cards.map((card) => (
              <span key={card} className="last-card">
                <Dots value={card} />
              </span>
            ))}
          </span>
        </React.Fragment>
      )}
    </div>
  );
}

export default LastSet;
