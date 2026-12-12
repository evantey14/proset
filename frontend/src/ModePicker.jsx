import React from "react";

import { colors } from "./constants";

const MODES = [
  { value: "default", label: "Default" },
  { value: "mono", label: "Monochrome" },
  { value: "bw", label: "Black & White" },
];

// Four candidate pickers, shown together for now so we can choose one.

export function ModeButtons({ mode, setMode }) {
  return (
    <div className="mode-picker">
      Mode:{" "}
      {MODES.map((m) => (
        <button
          key={m.value}
          className={`solve mode-button ${mode === m.value ? "current" : ""}`}
          onClick={() => setMode(m.value)}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

export function ModeLinks({ mode, setMode }) {
  return (
    <div className="mode-picker">
      Mode:{" "}
      {MODES.map((m, i) => (
        <React.Fragment key={m.value}>
          {i > 0 && " · "}
          {mode === m.value ? (
            <span>{m.label}</span>
          ) : (
            <a
              href="#"
              className="mode-link"
              onClick={(e) => {
                e.preventDefault();
                setMode(m.value);
              }}
            >
              {m.label}
            </a>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

export function ModeCards({ mode, setMode }) {
  return (
    <div className="mode-picker mode-cards">
      {MODES.map((m) => (
        <button
          key={m.value}
          className={`mini-card ${m.value} ${mode === m.value ? "current" : ""}`}
          onClick={() => setMode(m.value)}
          title={m.label}
          aria-label={m.label}
        >
          {colors.map((c) => (
            <span key={c} className={`dot ${c}`} />
          ))}
        </button>
      ))}
    </div>
  );
}

export function ModeRadios({ mode, setMode }) {
  return (
    <div className="mode-picker">
      Mode:{" "}
      {MODES.map((m) => (
        <label key={m.value} className="mode-radio">
          <input
            type="radio"
            name="mode"
            value={m.value}
            checked={mode === m.value}
            onChange={() => setMode(m.value)}
          />{" "}
          {m.label}
        </label>
      ))}
    </div>
  );
}
