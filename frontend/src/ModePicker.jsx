import React from "react";

import { colors } from "./constants";

const MODES = [
  { value: "default", label: "Default" },
  { value: "mono", label: "Monochrome" },
  { value: "bw", label: "Black & White" },
  { value: "stripes", label: "Stripes" },
];

export default function ModePicker({ mode, setMode }) {
  return (
    <div className="mode-cards">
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
