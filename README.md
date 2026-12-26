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

The original workers.dev deployment was created under a temporary account. Confirm it has been claimed by the operator. Check ownership and the URL before submission. On the free plan, keep billing disabled and monitor provider quotas. A continuous match generates about 32,000 deliveries a day. Free inference limits may be substantially lower. The Worker caches model commentary by exact delivery fact. Replace any previously exposed provider keys and admin password with new encrypted secrets.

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

### Check a deployment from Codespaces

These read-only checks use Node 24 and curl. The release check compares the served assets with the current Git checkout, checks the public push key and confirms the demo sequence advances. Its default is the original workers.dev URL. Pass a different URL as the first argument when testing another environment.

```sh
node verify-release.js
# Local Worker running at port 8787
node verify-release.js http://localhost:8787
# Requires Python Playwright and Chromium
python browser-test.py http://localhost:8787
```

The browser test creates two clean contexts and checks the match page, theme, analytics, offline scorecard and cached guide. It accepts CHROMIUM_PATH for nonstandard browser locations. The verification scripts do not create accounts, trigger the simulator or post chat.

## Using the extended match centre

The home screen opens on the current match. Open Match guide for the welcome page and playing instructions.

| Feature | How to use it |
|---|---|
| Profile and admin | Sign in and open My picks for lifetime points and 30 recent predictions. Admins also see connected sockets, subscriptions, model response status and a Simulate button. |
| Analytics | Inspect cumulative scores with the slider and compare the chase with the first innings. The bars below show runs per over. |
| Innings recap | Open the expandable recap above the feed after an innings ends. Three highlights come from saved data. A model sentence appears when inference succeeds. |
| Voice | Sign in and select Voice in Ask the match. Permit microphone access in a browser with speech recognition. The browser may send audio to its speech provider. Text input remains available. |
| Alerts | On HTTPS, sign in and enable Wicket alerts. Grant notification permission. Click Alerts on to unsubscribe. On iOS install to the home screen first. Push keys are generated on first use and persisted by the Durable Object. |
| Offline | Visit once online and wait for worker activation. Install via the browser menu. The shell, last scoreboard and recent feed are cached. Reconnect to participate. |
| Appearance | Toggle the sun or moon. Four, six and wicket banners respect reduced motion. |

## Optional Redis gateways

The Cloudflare deployment uses its own WebSocket hub. For two Node gateway instances with a common publisher, use Docker Compose on a machine with access to the origin. Set ORIGIN to the reachable Worker URL for both commands.

```sh
export ORIGIN=https://krikbuzz-live.sequoia-condition.workers.dev
docker compose up -d --build
node gateway-test.js
docker compose down
```

Route /ws through a TLS load balancer to localhost ports 19001 and 19002 to use this tier. Keep the other routes on the Worker. The Compose ports bind only to localhost. Redis is private to the Compose network. The probe expects an origin with at least two deliveries. The two Node processes and publisher were exercised locally against Redis 7. No separate hosted Redis service has been provisioned.

## Verification status for the extended version

Seven tests passed locally with BASE_URL, including a mocked provider failure and encrypted push payload test. Browser checks covered mobile layout, signup, prediction history, settlement, admin delivery, chart, recap persistence, offline scorecard and simulated voice input. The direct local 50-client run recorded a 10 ms maximum for the five live deliveries per connection. Separate Redis testing checked ordered delivery on both gateways. These are local results. Live rollout, provider credentials, real voice recognition and real notification receipt require independent verification. The free plan has no uptime guarantee.

After deployment check /api/matches/demo/push-key for a JSON public key, sign in as admin and inspect My picks. Confirm a provider status of HTTP 200, then look for starred commentary. A 401 suggests checking credentials, and a 429 suggests checking quota.

## AI usage log

Dec 25, 2026 — Surender supplied the competition brief, design choices and submission constraints. OpenAI Codex assisted with architecture, implementation, SVG artwork, documentation, deployment and testing.

At runtime worker.js tries Groq llama-3.1-8b-instant then Gemini 2.5 Flash. Commentary sends a single ball fact asynchronously. Chat sends message text for SAFE/BLOCK classification. Ask sends the question for intent classification and renders server-calculated facts. No credentials go into prompts. Provider timeouts or quota exhaustion leave template commentary, a limited keyword filter and rule-based question matching. Moderation is weaker in this mode. Model commentary can still misdescribe a play. Avoid personal information in chat and questions.


Dec 25, 2026 — Codex added the optional Redis gateways, browser features, Web Push, tests and summaries. Recaps send the final score and three computed facts to the provider. Commentary reuse matches the same batter and delivery description. The app records HTTP status for operator diagnostics without exposing tokens.
