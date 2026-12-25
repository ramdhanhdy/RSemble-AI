# Working on RSemble

`docs/SPEC.md` says what to build. `design/mockup.html` says how it looks and what it says. When they disagree, ask.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app at http://127.0.0.1:4310. Set `RSEMBLE_FAKE=1` for practice mode |
| `npm run build && npm start` | Serves the built app |
| `npm run check` | Types, lint, size limits, tests, build. Run it before every commit |
| `npm run check:ui` | Interface checks in Chrome, in practice mode, on port 4391 |
| `npm run login:chatgpt` | Signs in to a ChatGPT plan |

Node runs the TypeScript in `src/server` directly, so write only types that can be erased, and import with the `.ts` ending.

## Where things are

- `src/shared`: the stored records, what the server sends, and how answers are ranked.
- `src/server/judging`: what the judge is sent and how its reply is read.
- `src/server/models`: the only code that knows keys, tokens or pi-ai. Everything else uses `gateway.ts`.
- `src/server/run.ts` does one question, `work.ts` starts and saves work, `live.ts` follows and stops it.
- `src/web`: the interface. Pages in `pages`, their pieces in `parts`.

## Rules the app must keep

1. Names stay hidden from the judge. It gets the question, the notes and shuffled answers labelled A, B, C. Never a model name, a service name or a setting. Answer texts are sent unchanged.
2. Every score has a reason. If the reply lacks a score, a reason or a label, the judge is asked once more and told what was wrong. After that, judging has failed.
3. Scores are stored as the judge gave them. Rounding happens only on screen.
4. A run records what it used, so later changes never alter history.
5. Keys and tokens stay on the server. They never appear in a run, a log or an error message.
6. The server listens on 127.0.0.1 only.

Each rule has a test in `tests/rule-*.test.ts`. Change the test first when a rule changes.

## Limits

At most 4,000 lines in `src`, 300 lines in a file and 12 runtime dependencies. `npm run size` checks this.

## Habits

- One job per screen. Show results in plain words, without ids or internal terms.
- Nothing is versioned. Editing changes the thing itself.
- Never call a real model from a test. Use practice mode, or the local stand-in server in `tests/stand-in.ts`.
