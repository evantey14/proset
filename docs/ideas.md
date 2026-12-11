# Ideas

Future ideas for Pro Set. Nothing here is planned yet. Move an idea into a design doc under `docs/superpowers/specs/` when we pick it up.

## Gameplay

- **Game modes.** For example, play with fewer colors (5 or 4 dot colors, so a smaller deck and an easier game), or shuffle which color sits in which dot position each game.
- **Show who found each set.** A brief "Tiramisu found 4 cards" note when the table changes.
- **High scores you can trust.** Leave games where "Solve" was used out of best times, or record whether it was used and how many players there were.

## Multiplayer

- **Rooms by URL** (`/r/abc`), so separate groups don't share one game.
- **Keep your name across refreshes.** Store a token in the browser, and maybe let players choose a name.
- **Connection limits.** Cap the number of sockets per IP if the public box ever gets abused.

## Small cleanups (from the modernization review)

- `README.md` fails `npm run fmt:check`.
- Set `engines` to Node `>=24.2`, since `import.meta.main` is undefined on 24.0 and 24.1.
- The traversal test should put a sentinel file next to the temp `dist`, so it actually exercises the guard.
- The malformed-frames test should wait for the server, for example by sending a valid guess afterwards and asserting the exact score.
