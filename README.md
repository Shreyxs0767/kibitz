# Kibitz

Free, unlimited chess game reviews. Stockfish 19 runs in your browser, so every
review is free and nothing is sent to a server.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000. The engine test page is at `/dev`.

## Useful commands

- `npm test`: run the tests (move labels, accuracy, coach text)
- `npm run openings`: rebuild `data/openings.json` from the Lichess openings dataset

## Where things are

- `lib/analysis/`: win %, accuracy, move labels, coach explanations, game phases
- `lib/engine/`: talks to Stockfish (in a Web Worker)
- `lib/openings/`: opening names and book moves
- `lib/game/`: PGN parsing
- `tests/`: tests for all of the above

See `CREDITS.md` for licences.
