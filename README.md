# Krikbuzz Live

[Open the match](https://krikbuzz-live.sequoia-condition.workers.dev) · [Edit in Codespaces](https://codespaces.new/Surenderdubeyofficial/krikbuzz-live) · [Architecture](ARCHITECTURE.md)

Surender Dubey • Bharati Vidyapeeth's College of Engineering • Individual entry

India and Australia play a looping simulated T20. Watch as a guest, then sign in to pick the next over, chat or ask about the current innings.

## Try it

Public demonstration fan login on the initial deployment is **guest@krikbuzz.example** with the intentionally public password **PublicFan26**. Anyone can use this account. Create a separate fan to avoid shared prediction locks. On a fresh database create the fan through Sign in → Create account. Administrator access requires the operator's private configuration.

1. In Live feed, note the score and last delivery. Disconnect briefly, reconnect and watch the missed deliveries return.
2. Select a bucket before the first delivery of the indicated over. Check Leaderboard after six legal balls.
3. Ask “Who is the top scorer?” and compare with Scorecard. Try “What is tomorrow's weather?” to check refusal.
4. Load the page once online. After the service worker activates, reload offline and select Scorecard to see the last saved state.

## Setup

Use GitHub Codespaces or Node 24. From the repository root run

```sh
npm ci
cp .env.example .dev.vars
npm run dev
```

Open port 8787. The first API request starts the match alarm. Wrangler keeps local SQLite data in .wrangler. Use a private development environment for secrets. Never commit .dev.vars.

| Variable | Use |
|---|---|
| GROQ_API_KEY | Primary inference through Groq |
| GEMINI_API_KEY | Gemini fallback or sole provider |
| ADMIN_EMAIL | Reserved private operator email, configure before first signup |
| ADMIN_PASSWORD | Long unique password for that account |

## Deployment and online maintenance

The original workers.dev deployment was created under a temporary account and requires claiming. Check ownership and the URL before submission. On the free plan, keep billing disabled and monitor provider quotas. A continuous match generates about 32,000 deliveries a day. Free inference limits may be substantially lower.

In Cloudflare Workers & Pages open krikbuzz-live → Settings → Variables and Secrets. Store the four values as secrets and deploy. To update from GitHub connect the existing Worker to this repository in Builds, select main, use npm ci and npx wrangler deploy. Alternatively run npx wrangler login and npm run deploy from a browser-enabled development environment signed into the owning account. Keep the same Worker name and MATCH binding to retain data. A fresh account gets a different URL and empty database.

## Verification

```sh
npm test
# With local development server running in another terminal, no AI keys
BASE_URL=http://localhost:8787 npm test
# With Python Playwright and Chromium at /usr/bin/chromium, after at least two balls
python load.py https://krikbuzz-live.sequoia-condition.workers.dev
```

The integration suite creates a disposable fan and posts test chat. Use a local database. The load probe checks sequence continuity from two deliveries back and measures five new balls after all 50 sockets receive snapshots. It compares client and server wall clocks, so clock skew matters. On Dec 25, 2026 the maximum observed was 75 ms for 250 live messages. A separate measurement including connection setup and replay reached 3294 ms. Results vary by network.

## Feature status

- Implemented and exercised locally — signup/login, fan restrictions, legal-ball scoring, replay, prediction locking, points calculation, chat limits, abuse filter and data-backed answers.
- Live browser checks — guest viewing, signup, question, offline reload, public fan login via API and WebSocket delivery. Charts, leaderboard and chat are in the UI.
- Requires private configuration — model calls and admin login. No provider output was verified on the original deployment.
- Limitations — one coordinator per match, no Redis replicas, voice, wicket push or AI innings summaries. Alarm delivery can vary. Free-tier uptime is not guaranteed.

## AI usage log

Dec 25, 2026 — Surender supplied the competition brief, design choices and submission constraints. OpenAI Codex assisted with architecture, implementation, SVG artwork, documentation, deployment and testing.

At runtime worker.js tries Groq llama-3.1-8b-instant then Gemini 2.5 Flash. Commentary sends a single ball fact asynchronously. Chat sends message text for SAFE/BLOCK classification. Ask sends the question for intent classification and renders server-calculated facts. No credentials go into prompts. Provider timeouts or quota exhaustion leave template commentary, a limited keyword filter and rule-based question matching. Moderation is weaker in this mode. Model commentary can still misdescribe a play. Avoid personal information in chat and questions.
