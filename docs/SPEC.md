# RSemble: specification

Status: design for the first build, 25 December 2026.

## What it is

RSemble is a personal web app that runs on your own computer. You type a question once. Several AI models answer it at the same time. Another model, the judge, scores the answers without seeing which model wrote which. You read the best answer first, and you can ask for all the answers to be combined into one.

A second use is finding out which model suits your kind of work: you save a list of questions as a set, run the whole set, and get one table of scores.

## Why it is being rebuilt

The earlier app grew a research lab, versioned prompts and scoring rules, audit records and several overlapping screens. It became too complex to use, and its interface became cluttered. This version starts from an empty repository and keeps only what the paragraph above describes.

Rules for the rebuild:

1. No code is taken from the earlier app. Everything here is written new.
2. One job per screen. A control appears only where it is used.
3. Nothing is versioned. Editing a question, a set or the judging notes simply changes it. A finished run keeps its own copy of what it used, so history stays true.
4. The interface shows results in plain words. No hashes, record ids, schema names or internal terms.

## Screens

`design/mockup.html` is the reference for what each screen holds and for its wording. Open it in a browser and click through it. `design/DESIGN.md` is the reference for colour, type, layout and motion, which replaced the look of the mockup on 25 December 2026. Where this document and either reference disagree, ask before building.

### Ask (home)

- A question box and one button, "Ask N models".
- Under it, one line that says who answers and who judges, with two links:
  - **Change** opens the list of models as on/off chips. The choice applies to this question only. Fewer than two selected models disables the button and says why.
  - **Add judging notes** opens a text box for telling the judge what matters for this question. Empty means general judgement.
- The three most recent questions.

### Run (the same page, while it works and when it is done)

While working:
- One row per model: Waiting, Writing with a live word count, Done with the time taken, or Failed with the reason in plain words.
- Then one line: the judge is judging, names hidden.
- **Judge the N answers now** appears as soon as two answers are done and at least one model is still working. It cancels the models that are still working and judges the answers that are in. Those models are listed in the result as "Stopped early", not as failed. In a set run it applies to the question in progress.
- Stop cancels every call. A stopped run is not saved.

When done:
- **Best answer** first: model name, score out of 5, the full answer, why it won, what it missed, and Copy.
- **Other answers** in score order. Each opens to show the full answer, what was good and what it missed.
- **Across the answers**: what they agree on and where they differ, as the judge reported it.
- **Combine all N into one** asks the judge model to write a single answer from all of them. The combined answer takes the top position, with Copy and a way back to the best answer. A run keeps one combined answer.
- One line of facts: judge, date, total time.

Special cases:
- One model fails: the others continue, and the failed one is listed with its reason.
- Only one model answers: show that answer and say there is nothing to compare.
- No model answers: say so, with Ask again.
- The judge fails or returns something unusable: show all answers without scores, say judging failed and why, and offer Judge again. Never show a ranking the judge did not produce.

### Sets

- List of sets: name, number of questions, last run, best average.
- One set: its questions, each with a short title and the question text. Add, edit and delete. "Run this set with N models". Past runs of the set.
- Set result: a headline naming the model with the best average, then one table. Rows are models sorted by average. Columns are question numbers and the average. The best score in each column is highlighted. Below it, the numbered questions; each opens that question's full result.
- While a set runs: "Question 2 of 3", then the same per-model rows as a single run. Questions run one after another; the models answer each question at the same time.

### History

- Every finished run, newest first: start of the question, best model and score, number of models, date. Set runs appear as one entry each.
- A search box that filters by the words in the question.

### Models

- **Answering models**: each has an on/off switch (answers by default), the service it comes through, and an effort setting.
- **Add a model**: choose the service, type the model name, press Test. Add is enabled only after the test passes. The typed text is matched first against the names of the models already in the list, then against the service's known models by id and by name, ignoring upper and lower case. If nothing matches, it is tried as the service's own id. When the service does not know it, the message says so and shows what an id looks like for that service.
- **Remove**: every model has a Remove link. The current judge cannot be removed until another judge is chosen. Past runs keep the models they used.
- **Judge**: one model and its effort. If the judge is also switched on as an answering model, warn that it would score its own answer.
- **Connections**: each service says whether it is ready. If not, it says exactly what to do. Each has a Test button.

Navigation has four entries: Ask, Sets, History, Models. A light and a dark theme follow the system setting, with a manual switch.

## Rules the app must keep

1. **Names stay hidden from the judge.** Answers are shuffled with a secure random source and sent as "Answer A", "Answer B" and so on. The judge request contains the question, the judging notes and the labelled answers. It never contains a model name, a service name or a model's settings. The text of an answer is sent unchanged, so a model that names itself in its own answer is not masked.
2. **Every score has a reason.** The judge returns, for each answer: a score from 1.0 to 5.0, a reason, what was good and what was missed. If any answer lacks a score or a reason, or a label is missing or repeated, the app asks the judge once more, saying what was wrong. If that also fails, judging has failed.
3. **Scores are stored as the judge gave them.** No rescaling, no rounding beyond one decimal for display.
4. **A run records what it used.** The question, notes, models, efforts, judge, every answer, every score and reason, the combined answer, times and any errors.
5. **Keys stay on the server.** The browser never receives a key or token. Keys and tokens are never written into a run, a log or an error message.
6. **The server listens on this computer only** (127.0.0.1).
7. **Error messages say what happened.** "Refused" is used only when the service answered with an error. When the connection dropped or no answer came, the message says the connection was lost or that the service did not answer.

## How it is built

One Node program serves both the interface and a small API. One repository, one `package.json`.

| Part | Choice |
|---|---|
| Language | TypeScript, strict |
| Server | Node 22 or newer, Hono |
| Interface | React with Vite. Plain CSS using the values in `design/DESIGN.md`. No component library and no animation library. Fonts are bundled with the app. |
| Model calls | `@earendil-works/pi-ai`, behind one small module the rest of the app talks to |
| Live updates | Server-sent events from server to browser |
| Storage | JSON files under `data/` (ignored by git): `settings.json`, `runs/<id>.json`, `sets/<id>.json`, `set-runs/<id>.json` |
| Tests | Vitest for logic, Playwright for the interface |

### Model services

The model module exposes three operations: list the configured models with their readiness, test one model with a tiny request, and stream one answer. Everything else in the app uses only these.

| Service | How it connects |
|---|---|
| OpenRouter | `OPENROUTER_API_KEY` |
| Umans | `UMANS_API_KEY`, Anthropic-style messages at `https://api.code.umans.ai` (confirm against https://app.umans.ai/offers/code/docs) |
| ChatGPT plan | Sign-in through pi-ai, started by `npm run login:chatgpt`; the token is stored under `data/` |
| Gemini | `GEMINI_API_KEY` |

Keys are read from a `.env` file in the repository root, which git ignores. `.env.example` lists the names.

A **practice mode** (`RSEMBLE_FAKE=1`) replaces the model module with built-in practice models and a practice judge that need no keys and cost nothing. Tests and the interface checks run in this mode. It includes a model that fails and a judge that can be made to fail, so the special cases above can be exercised.

### Limits that keep it small

- App source without tests: at most 4,600 lines. The limit was 4,000 until the visual redesign of 25 December 2026, which added about 500 lines of styles.
- No source file longer than 300 lines. One idea per file.
- At most 12 runtime dependencies.
- `npm run size` checks all three and fails when one is exceeded.

## Done means

1. `npm install`, then `npm run dev` starts the app, and `npm run build && npm start` serves it at one local address.
2. `npm run check` passes: types, lint, tests, build and the size limits.
3. In practice mode, the interface checks pass for: ask and get a ranked result; combine and go back; one model failing; judging failing and Judge again; stop; create a set, run it and open a question from the table; search history; add a model only after its test; the judge-also-answers warning; both themes; phone width without sideways scrolling.
4. Tests prove rules 1, 2, 3 and 5 above. For rule 1, a test inspects the exact request sent to the judge and finds no model or service name outside the answer texts.
5. The screens match `design/mockup.html` in content and wording, and `design/DESIGN.md` in look and motion.
6. `README.md` says what the app is, how to start it, where the keys go and how to sign in to a ChatGPT plan. `AGENTS.md` has the commands and the rules above in under 60 lines.

Checks with real models (keys, sign-in, real answers) happen after the build, with the owner.

## Not in this version

Research studies on combining models. Versions of prompts, questions or scoring rules. Scoring-rule editors with scales and yes/no checks. File attachments. An audit list of records. Import from the earlier app. Export and import of archives. Cost forecasts. A command palette. Per-model long-term statistics pages. Accounts, sharing or hosting.

## Open questions

- Whether the earlier app's saved runs should be imported later.
- Whether file attachments are needed.
