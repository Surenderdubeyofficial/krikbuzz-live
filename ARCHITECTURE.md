# Krikbuzz Live architecture

```mermaid
flowchart TD
 Browser -->|HTML CSS JS| Assets[Worker static assets]
 Browser -->|HTTP and WebSocket| Worker
 Worker -->|demo| Match[Match Durable Object]
 Alarm[Self-scheduled alarm] -->|2700 ms target| Match
 Match -->|atomic delivery and settlement| SQLite
 Match -->|ball then optional commentary| Browser
 Match -->|single fact or input text| Groq
 Match -->|fallback| Gemini
 Browser -->|last state| Cache[Local storage and offline shell]
```

## Data model

| SQLite table | Contents |
|---|---|
| current | Single JSON snapshot with batting order, strike, target, legal balls and over history |
| balls | Integer seq primary key and delivery JSON, including fallback or generated line |
| users | UUID, unique email, display name, salted PBKDF2 password verifier and server role |
| sessions | Opaque bearer token, user and 24-hour expiry |
| picks | Composite user, innings and over key, bucket and nullable points |
| chat | User, display name, text and timestamp |

Innings numbers increase across matches. Odd innings set a target and even innings chase. Each innings ends at ten wickets, 120 legal balls or a successful chase. Wides add one without advancing the legal count. Wickets are simulated as striker dismissals. The simulator omits no-balls, byes and complex dismissal types. The leaderboard accumulates across cycles.

## HTTP and WebSocket contract

Public GET /api/health, GET /api/matches, GET /api/matches/:id/balls?since=seq and GET /api/matches/:id/leaderboard. The available id is demo. POST /api/auth/signup accepts email, password and name. POST /api/auth/login accepts email and password. Both return token and user.

Send Authorization Bearer token for POST routes under /api/matches/:id/

| Route suffix | JSON body | Rule |
|---|---|---|
| predictions | innings, over, bucket | 1-based over. 0-5, 6-10 or 11+. One per fan. |
| chat | text | Five accepted per ten seconds. Abuse returns 422. |
| ask | question | Returns answer |
| simulate | {} | Admin advances one delivery |

WebSocket /ws?matchId=demo&since=seq sends type ball in ascending order, then snapshot, then live events. Other types include board, comment and chat. No external model tools are required by the supplied contract.

## Walkthrough

**Reconnect.** A new page fetches the current state and a short tail. The socket registers and reads all later rows synchronously in the same coordinator turn. No delivery can interleave between the replay and snapshot. The client ignores duplicates and reconnects on gaps. It retains the latest 24 deliveries for display. Long replays currently materialize in memory. For production, page historical rows against a fixed watermark and buffer live events until the replay drains.

**Correctness.** One coordinator serializes mutations. A synchronous transaction stores each delivery, snapshot and settlement before fan-out. The first delivery, including a wide, locks the over. Exact predictions earn 10, adjacent 3, others zero. The server checks the session and ignores roles supplied at signup.

**Grounding.** The model selects a key from a closed set of statistics. The server supplies every number from the saved innings state. Unknown keys return a refusal. Intent errors remain possible. Commentary runs outside the score update path and replaces a factual template when available.

**At 100,000 fans.** A single coordinator hits socket and broadcast limits. Keep one sequencing writer and partition connections across gateway shards. Publish each committed sequence through a broker such as Redis, deduplicate on gateways and recover gaps from the durable log. Bound per-socket queues and disconnect slow readers with a resumable cursor. Index and archive chat, expire sessions, rate-limit inference, cache leaderboard results and load-test reconnect storms. These are future changes.
