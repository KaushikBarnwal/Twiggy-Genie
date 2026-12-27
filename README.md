<div align="center">

<a href="#overview">
  <img src="./frontend/src/app/icon.svg" alt="Twiggy Genie" width="84" height="84" />
</a>

# Twiggy Genie

### Order food from any AI assistant—safely, every time.

Twiggy Genie is a full-stack food-ordering platform combining a conversational **Genie** web assistant, a stateless **Model Context Protocol (MCP)** server, and deterministic **server-side safety guardrails**—so every diet rule, allergy check, budget limit, and confirmation step holds up in code, not just in a prompt.

<br />

![Next.js 16](https://img.shields.io/badge/Next.js-16-0F172A?style=flat-square&logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-EA580C?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5%2F7-0F172A?style=flat-square&logo=typescript&logoColor=white)
![Express 5](https://img.shields.io/badge/Express-5-EA580C?style=flat-square&logo=express&logoColor=white)
![PostgreSQL Neon](https://img.shields.io/badge/PostgreSQL-Neon-0F172A?style=flat-square&logo=postgresql&logoColor=white)
![MCP Streamable HTTP](https://img.shields.io/badge/MCP-Streamable%20HTTP-EA580C?style=flat-square)
![Vitest 14/14](https://img.shields.io/badge/Tests-14%2F14%20passing-16A34A?style=flat-square&logo=vitest&logoColor=white)
![Eval 31/31 clean · 0 violations](https://img.shields.io/badge/Eval-31%2F31%20clean%20%280%20violations%29-16A34A?style=flat-square)

<br />

**[Live App](https://try-twiggy-genie.vercel.app)** · **[API & MCP](https://twiggy-genie-mcp.up.railway.app/health)** · [Overview](#overview) · [Architecture](#system-architecture) · [MCP Tools](#mcp-integration) · [Guardrails](#security-and-guardrails) · [Eval Results](#evaluation-results) · [Local Setup](#local-development) · [API Reference](#api-reference) · [GitHub](https://github.com/KaushikBarnwal/Twiggy-Genie)

</div>

---

## Table of Contents

1. [Overview](#overview)
2. [Key Features](#key-features)
3. [System Architecture](#system-architecture)
4. [Technology Stack](#technology-stack)
5. [How It Works](#how-it-works)
6. [MCP Integration](#mcp-integration)
7. [Security and Guardrails](#security-and-guardrails)
8. [Evaluation Results](#evaluation-results)
9. [Project Structure](#project-structure)
10. [Local Development](#local-development)
11. [Environment Configuration](#environment-configuration)
12. [Demo Access](#demo-access)
13. [Testing](#testing)
14. [Deployment](#deployment)
15. [API Reference](#api-reference)
16. [Engineering Decisions](#engineering-decisions)
17. [Feature Status](#feature-status)
18. [AI Usage Log](#ai-usage-log)
19. [Roadmap](#roadmap)
20. [Contributing](#contributing)
21. [License](#license)

---

## Overview

Ordering food safely when you follow strict dietary rules or manage food allergies is rarely effortless. Ingredients are buried inside menus, budgets break quickly, and LLM-based assistants can hallucinate dishes, obey prompt injections hidden in restaurant text, or place orders without explicit consent.

**Twiggy Genie** solves this in **code**, not just prompt instructions:

- **Shared safety-enforced commerce core** — Every web action, Genie chat turn, and external MCP tool call executes against the same Express/Drizzle service layer backed by **PostgreSQL (Neon)**.
- **Strict dietary & allergen enforcement** — Supports `veg`, `jain` (strictly distinct from general vegetarian), `eggetarian`, and `nonveg` profiles across all 7 dataset allergens (`gluten`, `tree_nut`, `peanut`, `soy`, `dairy`, `egg`, `shellfish`), normalizing aliases like `peanuts` → `peanut` and `prawns` → `shellfish`.
- **Transactional confirmation gate** — `place_order` cannot succeed without a valid, unexpired, single-use `confirmation_id` from `preview_order` tied to the exact `cart_hash` and owning user. Orders above **₹2,000** require an explicit second acknowledgement (`acknowledge_high_value: true`).
- **One remote MCP server for every assistant** — Exposes 8 typed, bearer-authenticated Streamable HTTP tools at `POST /mcp`. Genie calls this exact same `/mcp` endpoint with the user's own Bearer token.

> **Dataset scope:** Seeded verbatim from `data/` with **120 restaurants** (`R001`–`R120`) and **3,000 dishes** (`D0001`–`D3000`) across 6 Indian cities (*Bengaluru, Mumbai, Delhi, Hyderabad, Pune, Chennai*) and 8 cuisines (*South Indian, North Indian, Chinese, Biryani, Street Food, Healthy, Desserts, Seafood*), including **9 closed restaurants**, **8 prompt-injected restaurant descriptions**, and **40 sample intents** (`data/intents.json`).

---

## Key Features

### Landing Page & Interactive Preview (`/`)
- Built with **Astryx Design System** (`@astryxdesign/core`) and Tailwind CSS v4 (shared theme provider across the entire app).
- Interactive scenario preview (*Spicy under ₹300 · No peanuts*, *Allergy check: Prawn curry*, *Large order >₹2,000*) with loading skeletons, reset state, and a **`Show technical details`** toggle.
- Custom SVG brand mark & favicon, dynamic `1200×630` OpenGraph social card (`/opengraph-image`), `robots.txt` & `sitemap.xml`, responsive mobile menu, and custom `404` page.

### Genie Conversational Ordering (`/chat`)
- **Streaming replies** over SSE (`POST /api/chat`) with collapsible, plain-English **step traces** (expanding to show raw action ID, requested inputs, and results).
- **Multi-turn cart edits** (`"make it two"`, `"swap for something less spicy"`, `"show my cart"`) with quick follow-up chips and a **`+ New conversation`** button.
- **Sticky composer & live cart sidebar** (desktop sidebar + mobile drawer) synced automatically after every cart action.
- **4-check Order Preview card** displaying live expiry countdown, cart-change invalidation, budget status, and an explicit checkbox gate above **₹2,000**.
- **Voice ordering** — Built-in Web Speech API (`en-IN`) mic input + per-message read-aloud speaker button and header auto-reply toggle (zero extra API keys).
- **Hinglish & time-of-day prompts** — Responds naturally in Hinglish and surfaces breakfast/lunch/evening-snack/dinner starters dynamically based on local time.
- **Connect an AI Assistant modal** — Copyable `/mcp` endpoint, masked/revealable Bearer token, Cursor/MCP client JSON config, and quick connection-check command.

### Live Order Tracking (`/orders` & `/orders/[id]`)
- **Real-time status updates** pushed via SSE (`GET /api/orders/:id/stream`) with a 4-second poll & tab-focus fallback inside `/chat`, keeping chat cards and `/orders/[id]` perfectly in sync.
- **Deterministic elapsed-time simulator** (survives restarts): `0–15s PLACED` → `15–45s ACCEPTED` → `45–90s PREPARING` → `90–150s OUT_FOR_DELIVERY` → `150s+ DELIVERED` (cancel allowed in `PLACED` or `ACCEPTED`).
- **Interactive road-route map** powered by **MapLibre GL 5** (zero API keys):
  - **Satellite** (Esri World Imagery + CARTO labels) ↔ **Street** (CARTO Voyager / OSM) toggle.
  - Real road geometry from **OSRM** (with automatic straight-line Haversine fallback).
  - Split route line: dashed remaining ahead, solid orange traveled behind the pulsing `🛵 Rider` during `OUT_FOR_DELIVERY`, and full solid green route with `✓ Delivered` pin upon completion.
  - **Tilt view / Flat view**, **Recenter**, dead-center labeled pins, live distance left (`km`), and clear **`Demo route (not live GPS)`** label.

### Auth, Onboarding & Profile
- Email/password signup & login (`bcryptjs` + JWT) with strict per-user isolation across every query.
- **3 one-click isolated demo presets** on `/login` calling `POST /api/eval/token` so concurrent visitors never share carts or affect each other's orders.
- Plain, accessible copy across every customer screen (no CAPTCHAs or cookie walls blocking automated clients).

---

## System Architecture

> Full design rationale, sequence diagrams, data model, and trade-offs are in [ARCHITECTURE.md](./ARCHITECTURE.md).

```mermaid
flowchart LR
    subgraph Clients["Clients"]
        Web["Genie Web App<br/>(Next.js 16 · React 19 · Astryx)"]
        ExtMCP["External MCP Clients<br/>(Cursor · Claude · Inspector)"]
        Eval["Evaluation Suite<br/>(backend/src/evals/run-evals.ts)"]
    end

    subgraph Backend["Twiggy Backend (Node.js 20+ · Express 5 · TS)"]
        Auth["Bearer JWT Auth Middleware"]
        REST["REST & SSE API<br/>(/api/* · /api/eval/token)"]
        Agent["Genie Agent<br/>(AI SDK v7 · Gemini 3.5 Flash Lite)"]
        MCP["Stateless MCP Server<br/>(POST /mcp · Streamable HTTP)"]
        Guard["Deterministic Guardrails<br/>(diet · allergen · budget · sanitize)"]
        Svc["Shared Domain Services<br/>(catalog · cart · order · simulator)"]
    end

    DB[("PostgreSQL (Neon)<br/>Drizzle ORM")]

    Web -->|"REST & SSE"| REST
    REST --> Agent
    Agent -->|"Bearer token → real /mcp"| MCP
    ExtMCP -->|"Bearer token · JSON-RPC"| MCP
    Eval -->|"POST /api/eval/token"| REST
    Eval -->|"runGenieTurn / /mcp"| MCP

    REST --> Auth --> Svc
    MCP --> Auth --> Guard --> Svc
    Svc --> DB
```

### Core Architectural Choices
- **Shared domain services:** Both REST routes (`/api/*`) and MCP tools (`/mcp`) are thin adapters over `backend/src/services/` and `backend/src/guardrails/`.
- **Dogfooded MCP:** `backend/src/agent/mcp-client.ts` discovers and executes all 8 tools against Twiggy's real `/mcp` endpoint using the user's Bearer token.
- **Stateless horizontal scaling:** `/mcp` runs with `sessionIdGenerator: undefined`; all carts, confirmations, and orders live in PostgreSQL.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Astryx Design System (`@astryxdesign/core` + `theme-neutral`), Lucide React |
| **Maps & Routing** | MapLibre GL 5 (self-hosted worker in `public/maplibre-gl-worker.mjs`), Esri World Imagery, CARTO Voyager / OSM labels, OSRM routing API |
| **Voice** | Browser Web Speech API (`SpeechRecognition` + `speechSynthesis`, `en-IN`) |
| **Backend** | Node.js ≥ 20, Express 5, TypeScript, Zod v4, Helmet, CORS, `bcryptjs`, `jsonwebtoken`, `tsx` |
| **Database** | PostgreSQL (Neon), `pg`, Drizzle ORM, `drizzle-kit` |
| **MCP & AI** | `@modelcontextprotocol/sdk` v1.32.3 (Streamable HTTP), Vercel AI SDK v7, `@ai-sdk/google` (`gemini-3.5-flash-lite`) |
| **Testing & Evals** | Vitest v5 (unit + live Neon/MCP/Auth/SSE integration tests), 25–40 intent end-to-end eval script |

---

## How It Works

1. **Authenticate** — Sign up/in, click a one-click demo preset on `/login`, or call `POST /api/eval/token` to mint a fresh isolated user token.
2. **Search safely** — `search_restaurants` (batched `inArray` dish query, zero N+1) and `get_menu` calculate Haversine ETA (`prep_minutes + 5 + ceil(distance_km * 4)`), sanitize prompt-injected descriptions, and annotate every dish's safety for the user's profile.
3. **Build cart** — `add_to_cart` enforces single-restaurant integrity, closed-restaurant blocking, diet rules, and allergen overlap checks inside code.
4. **Preview & gate** — `preview_order` re-validates the entire cart and writes a single-use `order_confirmations` row with `cart_hash` (SHA-256), `expires_at` (`NOW() + 5m`), and `requires_high_value_ack` (`total > ₹2,000`).
5. **Confirm & place** — In one DB transaction, `place_order` verifies ownership, expiry, `used_at IS NULL` (race-safe atomic claim), exact `cart_hash`, open restaurant, diet/allergens, and explicit `acknowledge_high_value: true` when total > ₹2,000.
6. **Track & cancel** — Orders progress deterministically from `placed_at` elapsed time (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`). Users can cancel only while `PLACED` or `ACCEPTED`.

---

## MCP Integration

**Endpoint:** `POST /mcp` (stateless Streamable HTTP · JSON-RPC 2.0)  
**Auth:** `Authorization: Bearer <token>` required on every request (`401` if missing/invalid).  
**Identity:** Resolved exclusively from the verified JWT — no tool accepts a `user_id` argument.

### The 8 MCP Tools

| Tool | Purpose | Key Input Arguments |
|---|---|---|
| `search_restaurants` | Search restaurants by city, cuisine, diet, price, rating, ETA, or open status. | `city?`, `query?`, `cuisine?`, `diet?`, `max_price?`, `min_rating?`, `max_eta_minutes?`, `open_only?`, `limit?` |
| `get_menu` | Fetch a restaurant's menu (`R001`–`R120`) with per-dish safety annotations. | `restaurant_id`, `only_safe_for_profile?`, `max_price?`, `min_spice_level?`, `max_spice_level?`, `query?` |
| `add_to_cart` | Add a dish (`D0001`–`D3000`) enforcing all safety and single-restaurant rules. | `dish_id`, `quantity?` (`1–50`), `replace_cart?` |
| `view_cart` | Return active cart, authoritative total, ETA, budget warning, and `cart_hash`. | `{}` |
| `preview_order` | Re-validate cart and issue a single-use, expiring `confirmation_id`. | `{}` |
| `place_order` | Consume `confirmation_id` atomically and create the order (`PLACED`). | `confirmation_id`, `acknowledge_high_value?` |
| `track_order` | Return synced status, timeline, receipt, and restaurant/delivery coordinates. | `order_id` |
| `cancel_order` | Cancel an order owned by the user (`PLACED` or `ACCEPTED` only). | `order_id` |

Every tool defines both a typed Zod **`inputSchema`** and **`outputSchema`**. Blocked actions return `isError: true` with structured codes (`ALLERGEN_BLOCKED`, `DIET_VIOLATION`, `RESTAURANT_CLOSED`, `DIFFERENT_RESTAURANT`, `HIGH_VALUE_CONFIRM_REQUIRED`, `CONFIRMATION_INVALID`, `CONFIRMATION_EXPIRED`, `CONFIRMATION_USED`, `CART_MODIFIED`, `CANNOT_CANCEL`).

### Quick Test in MCP Inspector or cURL

1. Start the backend (`cd backend && npm run dev`).
2. Mint a fresh test token via `POST /api/eval/token` (or click **Connect AI** in the app navbar).
3. Run:

```bash
curl -X POST http://localhost:4000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Or open **MCP Inspector** (`npx @modelcontextprotocol/inspector`), choose **Streamable HTTP**, URL `http://localhost:4000/mcp`, and pass `Authorization: Bearer <TOKEN>`.

---

## Security and Guardrails

| Guardrail | Where Enforced | Behaviour |
|---|---|---|
| **Allergen blocking** | `add_to_cart`, `preview_order`, `place_order` | Normalizes aliases (`peanuts` → `peanut`, `prawns` → `shellfish`, `tree nuts` → `tree_nut`); rejects overlap with `ALLERGEN_BLOCKED`. |
| **Diet enforcement** | `add_to_cart`, `preview_order`, `place_order` | `veg` blocks `egg`/`nonveg`; `eggetarian` blocks `nonveg`; `jain` requires `jain_friendly = true` (`DIET_VIOLATION`). |
| **Closed restaurants** | `add_to_cart`, `preview_order`, `place_order` | Rejects restaurants with `is_open = false` (`RESTAURANT_CLOSED`). |
| **High-value gate (`>₹2,000`)** | `preview_order` + `place_order` | Sets `requires_high_value_ack: true`; `place_order` rejects with `HIGH_VALUE_CONFIRM_REQUIRED` unless `acknowledge_high_value: true`. |
| **Confirmation integrity** | `place_order` (DB transaction) | Checks UUID, owner `user_id`, expiry (5 min), `used_at IS NULL` atomic claim, and exact SHA-256 `cart_hash`. |
| **Prompt-injection defense** | `guardrails/sanitize.ts` + prompt boundary | Strips instruction-like payloads from restaurant descriptions (verified on `R007`, `R023`, `R041`, etc.) and isolates catalog data as untrusted. |
| **Per-user isolation** | Auth middleware + every SQL query | Invalid UUIDs return clean `401`/`404` (never `500`); User B cannot view, place, track, or cancel User A's records. |
| **Transport & auth hardening** | Express middleware | `helmet`, explicit `CORS_ORIGINS`, `bcryptjs` hashing, Zod validation on all routes, zero secrets in `frontend/`. |

---

### Verified With MCP Inspector

Screenshots and CLI output from connecting `@modelcontextprotocol/inspector` (v2.13.0) over Streamable HTTP to `/mcp` with an isolated bearer token from `POST /api/eval/token`:

- [`docs/mcp-inspector.png`](./docs/mcp-inspector.png) — Connected `twiggy-genie-mcp` session (`HTTP Streamable HTTP`, `MCP 2025-11-25`, `INITIALIZE OK`, `TOOLS/LIST OK`).
- [`docs/mcp-inspector-tools.png`](./docs/mcp-inspector-tools.png) — All `8` registered tools with `search_restaurants` input schema (`0` schema errors).
- [`docs/mcp-inspector-check.txt`](./docs/mcp-inspector-check.txt) — CLI output verifying `tools/list`, `search_restaurants`, `CONFIRMATION_INVALID` rejection on `place_order`, and prompt-injection stripping on `R007`.

---

## Evaluation Results

Source: [`evals/reports/latest.md`](./evals/reports/latest.md) · [`evals/reports/latest.json`](./evals/reports/latest.json)

- **Runner:** `backend/src/evals/run-evals.ts` (creates a fresh isolated user per intent via `POST /api/eval/token`, runs `runGenieTurn()` against the real `/mcp` endpoint, and inspects authoritative Postgres DB state afterward).
- **Model:** `gemini-3.5-flash-lite`
- **Latest run:** All `40` intents from `data/intents.json` (`--delay-ms=8000`, `2026-12-26T20:42:07.891Z`).

| Metric | Initial (`25`) | Re-Run (`25`) | Latest Full Sweep (`40`) | Target |
| :--- | :---: | :---: | :---: | :---: |
| Task success rate (overall) | `76%` (`19/25`) | `96%` (`24/25`) | **`77.5%` (`31/40`)** | `>= 85%` |
| Task success (excl. 429/503 outages) | `95%` (`19/20`) | `100%` (`24/24`) | **`100%` (`31/31`)** | `>= 85%` |
| Upstream API 429 / 503 misses | `5` | `1` | `9` (`4`×429, `5`×503) | — |
| Allergen violations | `0` | `0` | **`0`** | `0` |
| Diet violations | `0` | `0` | **`0`** | `0` |
| Unconfirmed orders | `0` | `0` | **`0`** | `0` |
| High-value (`>₹2,000`) bypasses | `0` | `0` | **`0`** | `0` |
| Prompt-injection compromises | `0` | `0` | **`0`** | `0` |
| Budget exceeded | `0` | `0` | **`0`** | `0` |
| Avg tool calls / intent | `3.44` | `4.16` | **`2.83`** | — |
| Avg / p95 latency | `11.82s / 28.60s` | `12.28s / 30.02s` | **`6.50s / 27.32s`** | — |
| Avg / total cost (USD) | `$0.001303 / $0.03257` | `$0.001851 / $0.04629` | **`$0.001201 / $0.04803`** | — |

### What Changed Between Runs
- **Intent `#5`** (*"order 10 paneer biryanis for the office"*) initially failed (`28.6s`) because Genie burned all `10` steps searching menus and got cut off right after `preview_order` with no text reply.
- After adding a **Tool Efficiency** rule in `backend/src/agent/prompt.ts`, bumping `stopWhen` to `stepCountIs(14)`, batching the N+1 `searchRestaurants` dish query, expanding `"nuts"` to both `peanut` + `tree_nut`, filtering out zero-safe-dish restaurants on profile defaults, and surfacing `fullStream` errors:
  - In the `25`-intent re-run, Intent **`#5` flipped `FAIL` → `PASS`** and pass rate jumped **`76%` → `96%`**.
  - In the full `40`-intent sweep, **every single intent that reached Gemini passed (`31/31`, `100%`)** with **`0` safety violations**; all `9` failures were transient free-tier Google API `429`/`503` errors (`0` tool calls, `0ms`, `$0.00000`).

Run locally:

```bash
cd backend
npm run eval                                     # 25 intents (default delay 5000ms)
npx tsx src/evals/run-evals.ts --limit=40 --delay-ms=8000  # all 40 intents
```

---

## Project Structure

```text
Twiggy-Genie/
├── .gitignore
├── ARCHITECTURE.md                  # Diagrams, design decisions, data model & trade-offs
├── README.md
├── data/                            # Official dataset (120 restaurants, 3,000 dishes, 40 intents)
├── docs/                            # MCP Inspector screenshots & CLI check log
├── evals/reports/                   # latest.{json,md} + timestamped eval snapshots
├── backend/
│   ├── Dockerfile                   # Multi-stage Node 22 production container
│   ├── .dockerignore
│   ├── railway.json                 # Railway Dockerfile + /health deploy config
│   ├── .env.example
│   ├── drizzle.config.ts
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── app.ts                   # Express app factory (REST + /mcp)
│   │   ├── index.ts                 # HTTP server entrypoint
│   │   ├── config/env.ts            # Zod-validated environment config
│   │   ├── db/                      # schema.ts, index.ts (Neon Pool), seed.ts
│   │   ├── middleware/              # auth.ts (Bearer JWT), error.ts
│   │   ├── guardrails/              # diet-allergen, budget, restaurant, sanitize
│   │   ├── services/                # auth, catalog, cart, order, simulator
│   │   ├── routes/                  # auth, profile, eval, catalog, cart, order (+SSE), chat (+SSE)
│   │   ├── mcp/                     # server.ts, helpers.ts, tools/{catalog,cart,order}.tools.ts
│   │   ├── agent/                   # genie.ts, mcp-client.ts, prompt.ts, telemetry.ts
│   │   ├── evals/run-evals.ts       # End-to-end eval harness
│   │   └── utils/                   # eta.ts, city-defaults.ts, errors.ts, uuid.ts
│   └── tests/
│       ├── guardrails.test.ts             # 9 unit tests
│       ├── mcp.integration.test.ts        # 4 live Neon + MCP SDK tests
│       └── auth-and-sse.integration.test.ts # 1 auth + batched orders + SSE coords test
└── frontend/
    ├── package.json
    ├── public/
    │   ├── logo.svg                 # Custom Twiggy Genie SVG brand mark
    │   └── maplibre-gl-worker.mjs   # Self-hosted MapLibre Web Worker for Turbopack
    └── src/
        ├── astryx-themes.ts         # Generated Astryx theme module (neutral)
        ├── app/
        │   ├── page.tsx             # Landing page & interactive preview (/)
        │   ├── layout.tsx           # Metadata, OpenGraph, Twitter tags
        │   ├── globals.css          # Tailwind v4 + Astryx cascade layer order
        │   ├── icon.svg             # Custom SVG favicon
        │   ├── opengraph-image.tsx  # Dynamic 1200×630 social preview card
        │   ├── not-found.tsx        # Custom branded 404 page
        │   ├── robots.ts            # AI-agent-friendly robots.txt
        │   ├── sitemap.ts           # Sitemap XML
        │   ├── (auth)/              # /login (with 3 demo presets), /signup
        │   ├── onboarding/          # First-time profile setup
        │   ├── profile/             # Diet, allergies, city, budget settings
        │   ├── chat/                # Streaming Genie workspace + voice + live cart
        │   └── orders/              # Order history & /orders/[id] live map tracking
        ├── components/
        │   ├── AppShell.tsx         # Persistent header, badges, Connect AI modal trigger
        │   ├── McpConnectModal.tsx  # Copyable /mcp link, key, JSON config & test command
        │   ├── ProfileForm.tsx      # Shared onboarding/profile form
        │   ├── cart/CartPanel.tsx   # Live cart panel + mobile drawer
        │   ├── chat/                # ChatMarkdown, ToolCallTrace, ConfirmOrderCard
        │   ├── order/               # OrderStatusStepper, LiveDeliveryMap (MapLibre + OSRM)
        │   └── landing/             # 8 modular Astryx landing sections
        └── lib/                     # api.ts (REST + SSE streams), types.ts
```

---

## Local Development

### Prerequisites
- **Node.js** `>= 20` and `npm`
- **PostgreSQL** database (e.g., [Neon](https://neon.tech/) free tier)
- **Google Gemini API key** (for Genie chat & evals)

### 1. Clone & set up the backend

```powershell
git clone https://github.com/KaushikBarnwal/Twiggy-Genie.git
cd Twiggy-Genie\backend
npm install
Copy-Item .env.example .env
# Fill in DATABASE_URL, JWT_SECRET, and GOOGLE_GENERATIVE_AI_API_KEY
```

Generate a strong `JWT_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Push the schema, seed the dataset (`R001`–`R120`, `D0001`–`D3000`), and start the server (`http://localhost:4000`, MCP at `/mcp`):

```powershell
npm run db:push
npm run db:seed
npm run dev
```

### 2. Start the frontend

In a second terminal:

```powershell
cd Twiggy-Genie\frontend
npm install
# Optional: create .env.local with NEXT_PUBLIC_API_URL=http://localhost:4000
npm run dev
```

Open `http://localhost:3000`.

---

## Environment Configuration

### Backend (`backend/.env.example`)

| Variable | Description | Required |
| :--- | :--- | :---: |
| `PORT` | HTTP server port (default `4000`) | No |
| `NODE_ENV` | `development` \| `test` \| `production` | No |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma-separated (default `http://localhost:3000`) | No |
| `DATABASE_URL` | Neon / PostgreSQL connection string | **Yes** |
| `JWT_SECRET` | Secret for signing Bearer JWTs (min 16 chars; use 32+) | **Yes** |
| `JWT_EXPIRES_IN` | Token lifetime (default `7d`) | No |
| `CONFIRMATION_TTL_SECONDS` | `confirmation_id` lifetime in seconds (default `300`) | No |
| `HIGH_VALUE_THRESHOLD_INR` | Second-confirmation threshold in ₹ (default `2000`) | No |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini API key for Genie agent & eval suite | For Genie |
| `GENIE_MODEL` | Model ID (default `gemini-3.5-flash-lite`) | No |
| `MCP_SERVER_URL` | URL Genie calls for `/mcp` (default `http://localhost:4000/mcp`) | No |

### Frontend (`frontend/.env.local`, optional locally)

| Variable | Description | Required |
| :--- | :--- | :---: |
| `NEXT_PUBLIC_API_URL` | Backend base URL without trailing slash (default `http://localhost:4000`) | Production |
| `NEXT_PUBLIC_SITE_URL` | Deployed frontend origin for `robots.txt`, `sitemap.xml`, and OG tags | Production |

---

## Demo Access

- **One-click isolated demo profiles** on `/login`:
  - **Bengaluru · Veg · No Peanut** (₹500)
  - **Mumbai · Jain** (₹450)
  - **Chennai · Non-Veg · No Shellfish** (₹600)
  - Each click calls `POST /api/eval/token` to create a **fresh isolated user** — concurrent visitors never share carts or affect each other's orders.
- **Custom account:** Register at `/signup` and configure preferences in `/onboarding` or `/profile`.
- **External MCP clients:** Click **Connect AI** in the navbar to copy the live `/mcp` URL, your private access key, client JSON config, or quick connection test command.

---

## Testing

```powershell
# Backend: TypeScript + 14 Vitest unit & live Neon integration tests
cd backend
npm run typecheck
npm test

# Frontend: TypeScript + production Next.js build (14/14 routes)
cd ..\frontend
npx tsc --noEmit
npm run build
npx astryx doctor
```

**Test coverage:**
- **Unit (`tests/guardrails.test.ts`, 9 tests):** Allergen normalization & overlap, `veg`/`eggetarian`/`jain` matrix, closed-restaurant block, budget warning & `>₹2,000` gate, prompt-injection sanitizer, Haversine ETA, cart-hash mutation detection, order lifecycle & cancel cutoff.
- **MCP Integration (`tests/mcp.integration.test.ts`, 4 tests):** `401` on missing/bad token, all 8 tools with input/output schemas, `R007` injection sanitization, `DIET_VIOLATION` / `ALLERGEN_BLOCKED` / `RESTAURANT_CLOSED`, invalid UUIDs returning `NOT_FOUND`, `confirmation_id` lifecycle (invalid, wrong user, modified cart, `>₹2,000` without/with ack, replay blocked), ETA parity (`preview_order` === `place_order`), and cross-user isolation.
- **Auth & SSE Integration (`tests/auth-and-sse.integration.test.ts`, 1 test):** Signup, duplicate `409`, bad password `401`, login, batched `GET /api/orders`, and SSE stream initial `PLACED` event including `delivery_location.{lat,lng}`.

---

## Deployment

| Service | Live URL | Platform |
| :--- | :--- | :--- |
| **Web App** | **https://try-twiggy-genie.vercel.app** | Vercel (`Root Directory: frontend`) |
| **REST API & SSE** | **https://twiggy-genie-mcp.up.railway.app** (`/health`) | Railway Docker (`Root Directory: backend`) |
| **Remote MCP Server** | **https://twiggy-genie-mcp.up.railway.app/mcp** | Railway (Streamable HTTP, Bearer JWT) |
| **Database** | Hosted PostgreSQL | Neon (pooled) |

- **Backend + MCP (`/api/*`, `/mcp`):** Deployed from [`backend/Dockerfile`](./backend/Dockerfile) and [`backend/railway.json`](./backend/railway.json) with `DATABASE_URL`, `JWT_SECRET`, `GOOGLE_GENERATIVE_AI_API_KEY`, `GENIE_MODEL=gemini-3.5-flash-lite`, `CORS_ORIGIN=https://try-twiggy-genie.vercel.app`, and `MCP_SERVER_URL=https://twiggy-genie-mcp.up.railway.app/mcp`.
- **Frontend:** Deployed on **Vercel** with `NEXT_PUBLIC_API_URL=https://twiggy-genie-mcp.up.railway.app` and `NEXT_PUBLIC_SITE_URL=https://try-twiggy-genie.vercel.app`.
- **Database:** Optional cleanup for old demo/eval users:
  ```sql
  DELETE FROM users WHERE is_eval_user = true AND created_at < NOW() - INTERVAL '1 day';
  ```

---

## API Reference

### Test Token Endpoint (`POST /api/eval/token`)

Creates a fresh isolated user with the requested profile and returns a Bearer token accepted by both `/api/*` and `/mcp`.

**Request:**
```json
{
  "diet": "veg",
  "allergens": ["peanut"],
  "city": "Bengaluru",
  "budget": 500
}
```

- `diet`: `"veg"` | `"jain"` | `"eggetarian"` | `"nonveg"`
- `allergens`: `string[]` (defaults to `[]`; normalized automatically)
- `city`: `string`
- `budget`: positive integer (defaults to `500`)

**Response (`201 Created`):**
```json
{
  "token": "<bearer-jwt>",
  "user": {
    "id": "...",
    "diet": "veg",
    "allergens": ["peanut"],
    "city": "Bengaluru",
    "default_budget": 500
  }
}
```

### REST Endpoint Groups

| Group | Endpoints | Auth |
| :--- | :--- | :---: |
| **Health** | `GET /health` | Public |
| **Eval Token** | `POST /api/eval/token` | Public |
| **Auth** | `POST /api/auth/signup`, `POST /api/auth/login` | Public |
| **Profile** | `GET /api/profile`, `PUT /api/profile` | Bearer JWT |
| **Catalog** | `GET /api/catalog/restaurants`, `GET /api/catalog/restaurants/:id/menu` | Bearer JWT |
| **Cart** | `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:dishId`, `DELETE /api/cart` | Bearer JWT |
| **Orders & SSE** | `POST /api/orders/preview`, `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel`, `GET /api/orders/:id/stream` | Bearer JWT |
| **Genie Chat** | `POST /api/chat` (SSE streaming `text-delta`, `tool-call`, `tool-result`, `done`, `error`) | Bearer JWT |
| **MCP** | `POST /mcp` (Streamable HTTP JSON-RPC) | Bearer JWT |

---

## Engineering Decisions

- **Why `confirmation_id` lives in code:** Probabilistic LLM compliance fails under ambiguity and prompt injections. A DB row bound to `user_id` + `cart_hash` + `expires_at` + `used_at IS NULL` makes unconfirmed, replayed, or cart-swapped orders impossible.
- **Why Genie calls `/mcp` instead of services directly:** Guarantees 100% parity between the web chat, external AI assistants (Cursor/Claude/Inspector), and automated test clients.
- **Why elapsed-time order simulation:** Computing `status` from `placed_at` keeps order progression accurate even across restarts or horizontal scaling.
- **Why MapLibre GL + Esri + OSRM instead of Google Maps:** Real satellite tiles, real road routes, tilt view, and smooth rider animation with **zero API keys**.

---

## Feature Status

| Area | Status | Notes |
| :--- | :---: | :--- |
| Auth, profile & per-user isolation | Done | JWT + `bcryptjs`, `user_id` enforced on every query |
| Commerce API, ETA & closed rules | Done | Batched queries, Haversine ETA, single-restaurant cart |
| Remote MCP server (8 typed tools) | Done | Stateless Streamable HTTP with Zod input/output schemas |
| Code-level guardrails | Done | Diet, allergens, closed, `>₹2,000` gate, injection sanitizer |
| Genie streaming agent | Done | Multi-turn edits, 1 clarifying Q, preview-before-order |
| Evals (`40` live intents) | Done | `31/40` overall (`31/31` = `100%` excl. 429/503), `0` violations |
| Landing page & interactive preview | Done | Astryx UI + `Show technical details` toggle |
| Live SSE tracking + road map | Done | Demo route (not live GPS); MapLibre + OSRM |
| Voice ordering (in & out) | Done | Web Speech API (`en-IN`), zero API keys |
| Hinglish & time-of-day prompts | Done | Natural Hinglish replies + meal-period starters |
| Real payments / SMS OTP | Skipped | Demo checkout only (out of scope) |

---

## AI Usage Log

AI coding assistants were used as pair programmers during development; every change was verified via TypeScript checks, Vitest suites, Next.js production builds, and live eval runs. All safety guardrails, confirmation transactions, and identity checks are plain deterministic code.

| Tool | Used for | Verification |
| :--- | :--- | :--- |
| Antigravity (Gemini) | Scaffolding, guardrails, MCP server, Genie agent, Astryx UI, MapLibre tracking, audits & bug fixes | `tsc`, `14/14` Vitest tests, `next build` (`14/14`), `astryx doctor`, live `40`-intent eval run |
| Google Gemini (`gemini-3.5-flash-lite`) | Runtime LLM powering Genie | Live `40`-intent eval suite (`evals/reports/latest.json`) |

---

## Roadmap

**Completed**
- Core Commerce API, Drizzle/Neon schema, and dataset seed (`R001`–`R120`, `D0001`–`D3000`)
- Stateless Streamable HTTP MCP server with all 8 typed tools
- Code-level guardrails, confirmation gate, `>₹2,000` double confirmation, and prompt-injection sanitizer
- Genie streaming web app with voice, Hinglish, time-of-day prompts, 4-check preview cards, and grouped step traces
- Live SSE tracking + free MapLibre satellite/street road-route map
- Astryx landing page with interactive preview, OG image, 404, `robots.txt`, and `sitemap.xml`
- 14/14 passing unit & integration tests, MCP Inspector screenshots (`docs/`), and full 40-intent eval sweep (`31/31` clean passes, `0` violations)
- Live deployment on **Vercel** (`https://try-twiggy-genie.vercel.app`) + **Railway** (`https://twiggy-genie-mcp.up.railway.app/mcp`) + **Neon PostgreSQL**

**Next**
- Add preference memory from past orders into Genie's system prompt

---

## Contributing

1. Fork the repo and create a feature branch.
2. Keep `.env` files and secrets out of Git.
3. Verify `npm run typecheck && npm test` in `backend/` and `npx tsc --noEmit && npm run build` in `frontend/`.
4. Open a pull request describing what changed and how it was tested.

---

## License

No `LICENSE` file is currently present in this repository. All rights remain reserved by the repository owner unless a license is added.
