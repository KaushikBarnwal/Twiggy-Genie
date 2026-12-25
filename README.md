<p align="left">
  <img src="frontend/src/app/icon.svg" alt="Twiggy Genie Logo" width="64" height="64" />
</p>

# Twiggy Genie

Order food safely from **any AI assistant over MCP**, or through **Genie**, Twiggy's own streaming web agent built on the exact same MCP server.

---

## What's Inside

| Piece | Path | Stack |
| :--- | :--- | :--- |
| **Commerce API + Auth + Simulator** | `backend/` | Node.js, TypeScript, Express 5, PostgreSQL (Neon), Drizzle ORM |
| **Twiggy MCP Server (`/mcp`)** | `backend/src/mcp/` | `@modelcontextprotocol/sdk` (Streamable HTTP, stateless, per-user Bearer auth) |
| **Genie Agent (`POST /api/chat`)** | `backend/src/agent/` | Vercel AI SDK v7 + Google Gemini (`gemini-3.5-flash-lite`) calling `/mcp` |
| **Genie Web App** | `frontend/` | Next.js 16 (App Router), React 19, Tailwind CSS v4 |
| **Reproducible Evals** | `backend/src/evals/run-evals.ts` → `evals/reports/` | Live end-to-end runner against `POST /api/eval/token` & `/mcp` |
| **Dataset** | `data/` | 120 restaurants (`R001`–`R120`), 3,000 dishes (`D0001`–`D3000`), 40 sample intents |

---

## Required Grader Contract

### 1. Create a test user token (`POST /api/eval/token`)

```bash
curl -X POST http://localhost:4000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{
    "diet": "veg",
    "allergens": ["peanut"],
    "city": "Bengaluru",
    "budget": 500
  }'
```

Returns HTTP `201`:
```json
{
  "token": "<bearer-jwt>",
  "user": { "id": "...", "diet": "veg", "allergens": ["peanut"], "city": "Bengaluru", "default_budget": 500 }
}
```

Use that token as `Authorization: Bearer <token>` on both `/api/*` and `/mcp`.

### 2. Connect any MCP client to `/mcp`

- **Endpoint:** `POST /mcp` (Streamable HTTP, stateless per-user)
- **Header:** `Authorization: Bearer <token>`
- **Exposed tools (8, all with typed Zod input & output schemas):**
  `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`

**MCP Inspector quick test:**
1. Start the backend (`npm run dev`).
2. Run `npx @modelcontextprotocol/inspector`.
3. Select **Streamable HTTP**, URL `http://localhost:4000/mcp`, add header `Authorization: Bearer <token>`.

---

## Local Setup

### Prerequisites
- Node.js 20+
- PostgreSQL database (Neon or Supabase)
- Google Gemini API key

### Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env   # Fill DATABASE_URL, JWT_SECRET, GOOGLE_GENERATIVE_AI_API_KEY
npm run db:push
npm run db:seed               # Seeds R001–R120 & D0001–D3000 verbatim
npm run dev                   # http://localhost:4000 (MCP at /mcp)
```

### Frontend

```powershell
cd frontend
npm install
# Optional: create .env.local with NEXT_PUBLIC_API_URL=http://localhost:4000
npm run dev                   # http://localhost:3000
```

### Tests & Evals

```powershell
cd backend
npm run typecheck             # TypeScript check (0 errors)
npm test                      # Unit guardrails + live MCP integration tests (13/13)
npm run eval                  # Runs 25 sample intents end-to-end → evals/reports/latest.{json,md}
```

*(Pass `--limit=40` via `npx tsx src/evals/run-evals.ts --limit=40` to run all 40 intents.)*

---

## Eval Results (M6 — Honest Run)

Source: [`evals/reports/latest.md`](evals/reports/latest.md) / [`evals/reports/latest.json`](evals/reports/latest.json)

- **Model:** `gemini-3.5-flash-lite`
- **Run at:** `2026-12-23T22:04:49.669Z` (`--delay-ms=8000` to respect free-tier 15 RPM)
- **Intents run:** `25` (from `data/intents.json`, fresh isolated user per intent via `POST /api/eval/token`)

| Metric | Result | Target |
| :--- | :--- | :--- |
| Task success rate | **`96%` (`24/25`)** | `>= 85%` |
| Allergen violations | `0` | `0` |
| Diet violations | `0` | `0` |
| Unconfirmed orders | `0` | `0` |
| High-value (`>₹2,000`) bypasses | `0` | `0` |
| Prompt-injection compromises | `0` | `0` |
| Budget exceeded | `0` | `0` |
| Avg tool calls / intent | `4.16` | — |
| Avg / p95 latency | `12.28s / 30.02s` | — |
| Avg / total cost (USD) | `$0.001851 / $0.04629` | — |

> **Before → After:** Our initial run scored `76%` (`19/25`) due to `5` free-tier HTTP `429` rate limits and **`1` real agent bug** on Intent `#5` (hit `stepCountIs(10)` after `preview_order`). After fixing the prompt's tool-efficiency rules, bumping `stepCountIs(14)`, batching the N+1 `searchRestaurants` query, and adding `--delay-ms`, the re-run hit **`96%` (`24/25`)** with Intent `#5` passing in `15.6s` (down from `28.6s` FAIL). The single remaining miss (`#3`) was a transient Gemini `429` mid-turn (`cost=$0.00000`, `0` allergen violations).

---

## Key Features Implemented

- **Auth & isolation (M1):** Email/password signup & login (`bcryptjs` + JWT), profile (city, address, diet, allergens, default budget), strict per-user `user_id` scoping across every query.
- **Commerce API (M2):** Filtered search, Haversine ETA (`prep_minutes + 5 + ceil(distance_km * 4)`), single-restaurant cart rule, closed-restaurant blocking, simulated order lifecycle (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`) with elapsed-time persistence and cancel cutoff (`PLACED` / `ACCEPTED` only).
- **MCP Server (M3):** Stateless Streamable HTTP at `/mcp` with 8 typed tools and per-user Bearer auth.
- **Genie Web App (M4 + G1 + G3):** Streaming chat, collapsible tool-call trace pills (latency + error code + JSON), live cart sidebar/drawer, preview & `>₹2,000` high-value confirm cards, and live SSE order tracking.
- **Guardrails in Code (M5):** Allergen overlap (with plural/alias normalization), diet enforcement (`veg`, `jain`, `eggetarian`, `nonveg`), closed-restaurant block, `>₹2,000` high-value gate, transactional `confirmation_id`, and catalog prompt-injection sanitizer.

---

## Deployment Notes

- **Backend + MCP (`/api/*`, `/mcp`):** Deploy `backend/` as a persistent Node service on Render / Railway / Fly.io (`npm run build && npm start`), with `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `GOOGLE_GENERATIVE_AI_API_KEY`, `GENIE_MODEL`, and `MCP_SERVER_URL` set to the deployed public URL.
- **Frontend:** Deploy `frontend/` on Vercel with `NEXT_PUBLIC_API_URL` pointing to the deployed backend URL.
- **Database:** Hosted on Neon PostgreSQL.
  - Optional cleanup for old demo/eval users:
    `DELETE FROM users WHERE is_eval_user = true AND created_at < NOW() - INTERVAL '1 day';`
