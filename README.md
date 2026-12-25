# RSemble

RSemble is a personal web app that runs on your own computer. You type a question once, several AI models answer it at the same time, and another model scores the answers without seeing which model wrote which. You read the best answer first and can have all of them combined into one.

You can also save a list of questions as a set and run it to see which model does best on your kind of work.

![The result of one question: the standings of four answers, then the best answer with its score](docs/result.png)

*A result in practice mode, which uses built-in answers and calls no AI model.*

This is a rebuild from scratch. The earlier, much larger version is kept on the `first-version` branch.

- What it does and how it is built: [docs/SPEC.md](docs/SPEC.md)
- How it looks and moves: [design/DESIGN.md](design/DESIGN.md)
- What each screen holds: open [design/mockup.html](design/mockup.html) in a browser

## Start it

You need Node 22.19 or newer.

```bash
npm install
npm run build
npm start
```

Then open http://127.0.0.1:4310. Only this computer can reach it. To use another port, set `RSEMBLE_PORT`.

While changing the code, `npm run dev` starts the same app at the same address and updates the page as you save. Changes to the server need a restart.

## Keys

Copy `.env.example` to `.env` in this folder and fill in the keys you have. You do not need all of them.

| Service | What it needs |
|---|---|
| OpenRouter | `OPENROUTER_API_KEY` |
| Umans | `UMANS_API_KEY` |
| Gemini | `GEMINI_API_KEY` |
| ChatGPT plan | A sign-in, see below |

Then open Models and press Test next to the service. A restart is not needed. Keys are read from this file only and never leave the server part of the app. Git ignores the file.

## Sign in to a ChatGPT plan

```bash
npm run login:chatgpt
```

Open the address it prints, sign in, and return to the terminal when it says you are signed in. If the browser cannot finish, paste the address it ended on into the terminal. The sign-in is stored under `data/`, which git ignores. To sign out, delete `data/chatgpt.json`.

New installations use GPT-5.6 Sol from the ChatGPT plan as the judge. Without a sign-in, choose another judge on the Models page.

## Try it without keys

Practice mode uses built-in answers and a built-in judge. It calls no AI model and costs nothing.

```bash
RSEMBLE_FAKE=1 npm run dev                  # bash
$env:RSEMBLE_FAKE = "1"; npm run dev        # PowerShell
```

Practice runs are stored apart from real ones, under `data/practice/`.

## Your data

Everything is stored as JSON files under `data/`: settings, runs, sets and set runs. To start over, stop the app and delete the folder.

## Check it

```bash
npm run check       # types, lint, size limits, tests and build
npm run check:ui    # the interface in Chrome, in practice mode
```
