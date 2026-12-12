# Display modes

## Intent

Give players a harder way to play by changing how the dots look. A mode is a personal view setting: each player picks their own, and the shared game, deck, rules, server and high scores stay as they are. First step toward the "Game modes" idea in `docs/ideas.md`.

## Modes

- **Default**: today's six colors (IndianRed, orange, #f5c518, MediumSeaGreen, RoyalBlue, MediumPurple). New players start here.
- **Monochrome**: six shades of gray, one per dot position. Shades stay in the darker half so every dot reads clearly on the #ebebeb card. Proposed: `#111`, `#333`, `#555`, `#6f6f6f`, `#898989`, `#a3a3a3`, darkest in the top-left position and lightest in the bottom-right, following the existing order red → purple.
- **Black & White**: every dot is plain black. Players tell dots apart only by position.

## Goals / non-goals

- Goal: switch modes at any time, mid-game, with no effect on other players.
- Goal: keep each player's choice across refreshes.
- Non-goal: server-side modes, different decks, fewer colors, separate high scores. Those come later.
- Anti-goal: a visual restyle. The selector must look like the existing plain controls (see the "Show me a set" button).

## Approaches

1. **CSS class per mode (chosen).** Add a mode class (`mono`, `bw`) to `#table`. Rules in `App.css` override the six dot backgrounds. `Card.jsx` is unchanged.
2. Palette arrays in `constants.js`, inline colors in `Card.jsx`. Rejected: moves colors out of CSS and touches more files for no gain at three modes.
3. CSS variables `--dot-1..6` set per mode. Rejected: an extra layer that pays off only with many or user-defined palettes.

Evan picked option 1.

## Design

- `App.jsx` holds `mode` state (`"default" | "mono" | "bw"`). It reads the initial value from `localStorage` (key `proset-mode`), falls back to `"default"` for missing or unknown values, and writes the value back on change.
- `#table` gets `className={mode}` (no class for default).
- `App.css` gets two blocks: `.mono .red { background: #111 }` … through `.mono .purple`, and `.bw .dot { background: black }`.
- `Info.jsx` gets a plain `<select>` labeled "Mode" with options Default / Monochrome / Black & White, placed just above the "Show me a set" button. It takes `mode` and `setMode` props. *(Claude's call: a native select is the plainest control and needs no new styling.)*
- Goal text: in Black & White mode it reads "an even number of each dot" instead of "each color dot". *(Claude's call.)*
- The mobile layout orders `#info` children with `order:`. The selector needs a sensible spot there too, next to the button.

## Left to the builder

- Exact gray values, if one looks too close to its neighbor in a screenshot.
- Tests: a small unit test for reading a stored mode (unknown → default) if that logic is pulled into `helpers.js`. Otherwise, check it in the browser with screenshots on desktop and mobile widths.
