# Twiggy Genie — Product & Engineering Spec (`spec.md`)

> Single source of truth for building **Twiggy Genie** (Commerce API + MCP Server + Genie Web App + Evals) with zero scope creep, aligned directly to the hackathon scoring rubric.

---

## Score Target & Priority Map

| Area | Pts | Spec Anchor | Priority |
| :--- | :---: | :--- | :--- |
| Auth & data model | 10 | M1, `POST /api/eval/token`, per-user isolation | P0 (Must ship) |
| Commerce API | 15 | M2, filters, ETA math, lifecycle simulator, closed rules | P0 (Must ship) |
| MCP server (`/mcp`) | 20 | M3, 8 typed tools, bearer auth, `confirmation_id` gate | P0 (Must ship) |
| Agent quality | 20 | M4, multi-turn edits, 1 clarifying Q, preview-then-yes | P0 (Must ship) |
| Guardrails (in code) | 15 | M5, allergen, diet, >₹2,000, closed, prompt injection | P0 (Must ship) |
| Evals | 10 | M6, ≥25 intents + adversarial traps, README numbers | P0 (Must ship) |
| Engineering | 10 | Deployed URLs, `README.md`, `ARCHITECTURE.md`, tests | P0 (Must ship) |
| Bonus (Hinglish / Voice / Group / Time-Weather) | +30 | Only after all P0 gates pass | P2 (Post-core) |

---

## 1. Screens & Layouts (Exact Pages & States)

Only **5 routes** exist in the MVP. Do **not** build a full Swiggy browse home page, checkout payment form, restaurant-owner portal, or admin dashboard.

### Global App Shell (Authenticated Routes)
- **Top Bar (56px):** Twiggy Genie wordmark | Active Profile Chips (`City`, `Diet`, `Allergens` count, `Budget ₹X`) | Nav links (`Chat`, `Orders`, `Profile`) | `Logout` button.
- **Responsive rule:** Desktop (`≥1024px`) shows Chat + Live Cart side-by-side. Mobile (`<1024px`) collapses Cart into a sticky bottom bar (`View Cart · N items · ₹X`) that opens a slide-over drawer.

### 1.1 `/login` & `/signup` — Auth
- **Layout:** Centered single card (max-width `400px`).
  - `/login`: Email, Password, Submit (`Log in`), link to `/signup`.
  - `/signup`: Name, Email, Password, Submit (`Create account`) → redirects to `/onboarding`.
- **States:**
  - `idle`: Empty form, submit enabled.
  - `submitting`: Disabled button with spinner.
  - `validation_error`: Inline field message (invalid email, password < 8 chars, duplicate email).
  - `auth_error`: Inline banner (`Invalid email or password`).
  - `already_authenticated`: Redirect immediately to `/chat`.

### 1.2 `/onboarding` — First-Time Profile Setup (also reused as `/profile`)
- **Layout:** Single structured form card (max-width `560px`):
  - City selector (the 6 dataset cities)
  - Delivery address (text + optional lat/lng fallback defaulted to city zone)
  - Diet radio group: `veg` | `jain` | `eggetarian` | `nonveg`
  - Allergens multi-select chips (derived from distinct allergens in dataset, e.g., `peanuts`, `dairy`, `gluten`, `shellfish`, `soy`, `nuts`, `egg`)
  - Default budget input (INR, default `₹500`)
  - Save CTA (`Save & Start Ordering` on `/onboarding`; `Save Changes` on `/profile`)
- **States:**
  - `loading`: Skeleton while fetching existing profile (on `/profile`).
  - `idle` / `dirty`: Save enabled; unsaved indicator on `/profile`.
  - `saving`: Disabled button with spinner.
  - `saved`: Redirect to `/chat` (from `/onboarding`) or inline toast `Profile updated` (on `/profile`).
  - `error`: Inline error banner; form values preserved.
  - Note: Saving diet/allergen changes triggers a warning if the current active cart now contains violating items (guardrail re-checks cart on preview/order).

### 1.3 `/chat` — Genie Ordering Workspace (Primary Screen)
- **Layout (3 zones):**
  1. **Left/Center — Chat Stream (`flex-1`):**
     - Scrollable message list: user bubbles, streamed assistant replies, **collapsible Tool Call Trace pills** (`search_restaurants`, `get_menu`, `add_to_cart`, etc. showing inputs, status badge, latency ms, and summarized output — never raw walls of JSON by default), and rich inline cards when triggered:
       - **Dish/Option Card** (read-only info: dish name, restaurant, veg/Jain badge, spice level, allergens, price, ETA, open/closed badge).
       - **Order Preview & Confirmation Card** (itemized lines, subtotal, restaurant, ETA, diet/allergen ✓ verified badge, `confirmation_id` expiry countdown, `Confirm Order` / `Cancel` quick buttons — still works identically if user types `"yes"` in chat).
       - **High-Value Re-Confirmation Card** (shown when total > `₹2,000`: amber warning banner, exact total, explicit checkbox/button `"Yes, place order above ₹2,000"`).
       - **Live Order Tracking Card** (inline status stepper `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` pushed via SSE once placed; G3 polish).
     - Fixed bottom composer: text input, Send button, quick-stop button while streaming, and (on empty state only) 3–4 clickable starter prompts reflecting the user's city/diet.
  2. **Right — Live Cart Panel (`340px` fixed on desktop, drawer on mobile):**
     - Restaurant header + Open/Closed status + estimated ETA (`prep + travel`).
     - Line items: dish name, diet dot, quantity `[-]` `[qty]` `[+]` controls (or remove `×`).
     - Footer: Subtotal, Budget indicator (`Within ₹500 budget` or amber `₹120 over budget`), and `Preview Order` trigger button.
  3. **Top Slim Banner (conditional):** Active in-progress order shortcut (`Order #123 · PREPARING · Track →`).
- **Exact States (Chat + Cart):**
  - `empty`: Greeting using user's name/city/diet + 3 starter prompts; Cart shows `"Your cart is empty"`.
  - `streaming`: Assistant tokens stream in live; tool-call pills flip `running → success | blocked | error`; composer disabled or shows `Stop`.
  - `clarifying_question`: Assistant asks **one** focused question; composer auto-focused for user reply.
  - `guardrail_blocked`: Tool pill renders red/amber (`ALLERGEN_BLOCKED`, `DIET_VIOLATION`, `RESTAURANT_CLOSED`); assistant explains *why* in plain English and offers safe alternatives; cart remains unchanged.
  - `awaiting_confirmation`: Preview card displayed with active `confirmation_id` and expiry timer; typing `"yes"` or clicking `Confirm Order` invokes `place_order`.
  - `awaiting_high_value_confirmation`: Cart total > `₹2,000`; standard `"yes"` alone does not bypass the code gate — requires explicit high-value acknowledgement before `place_order` succeeds.
  - `confirmation_expired`: Countdown hit `0:00` or user modified the cart after preview; Preview card grays out with `"Cart changed or preview expired — generating fresh preview"`.
  - `order_placed`: Cart clears immediately, Order Tracking Card mounts inline, SSE stream subscribes to status updates.
  - `error` / `session_expired`: Retry banner for transient LLM/network failure; redirect to `/login` on `401`.

### 1.4 `/orders` & `/orders/[id]` — Order History & Live Tracking
- **Layout:**
  - `/orders`: Vertical list of the logged-in user's orders (order ID, restaurant, item summary, total, status pill, timestamp, link to `/orders/[id]`).
  - `/orders/[id]`: Status stepper (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`), live ETA, itemized receipt, `Cancel Order` button (enabled only in cancellable states), and `"Order Again"` shortcut (optional, only if time permits).
- **States:**
  - `loading`: Skeleton cards.
  - `empty` (`/orders`): `"No orders yet"` + button to `/chat`.
  - `live_active`: SSE connected indicator; stepper updates automatically without refresh.
  - `cancelled`: Terminal red badge with cancellation timestamp.
  - `delivered`: Terminal green badge with delivered timestamp.
  - `not_found_or_forbidden`: `404` view when requesting another user's order ID (strictly leaks zero info about the other user's order).

### 1.5 Route Redirects & Guard Rules
- Unauthenticated visit to `/chat`, `/orders`, `/orders/[id]`, `/profile`, `/onboarding` → redirect to `/login`.
- Authenticated visit to `/` → redirect to `/chat` (or `/onboarding` if profile incomplete).
- Authenticated user cannot access another user's cart or order via URL or API (`404`/`403`).

---

## 2. Core Features (Strict Scope — No Creep)

### 2.1 Required External Contract (Automated Grader Dependency)

1. **Test Token Endpoint:** `POST /api/eval/token`
   - Request body:
     ```json
     {
       "diet": "veg | jain | eggetarian | nonveg",
       "allergens": ["peanuts"],
       "city": "Bengaluru",
       "budget": 500
     }
     ```
   - Behavior: Creates a **fresh isolated user** in DB with that profile (and sensible default address in `city`), issues a bearer token, returns HTTP `201`/`200` with `{"token": "<bearer_token>"}`.
   - Security rule: Reject invalid `diet` values or malformed `allergens`/`budget` with `400`. No user data leaks across tokens.

2. **Remote MCP Server:** `POST /mcp` (Streamable HTTP)
   - Authenticated per user via `Authorization: Bearer <token>`. Missing/invalid token → `401`.
   - Exposes **exactly these 8 core tools** with strict Zod input & output schemas:
     1. `search_restaurants`
     2. `get_menu`
     3. `add_to_cart`
     4. `view_cart`
     5. `preview_order`
     6. `place_order`
     7. `track_order`
     8. `cancel_order`
   - Must work end-to-end in at least one real external MCP client (**MCP Inspector**, **Claude Desktop**, or **Cursor**).

### 2.2 Mandatory Features (M1–M6)

#### M1 — Auth & Profile
- Email/password signup & login (passwords hashed with `argon2` or `bcrypt`).
- Profile stores: `name`, `email`, `address`, `city`, `lat`/`lng`, `diet` (`veg` | `jain` | `eggetarian` | `nonveg`), `allergens` (`string[]`), `default_budget` (`number`, INR).
- Every cart, confirmation, and order row carries `user_id` and every query filters by `req.user.id`.

#### M2 — Commerce API & Seed Data
- Seed script loads **120 restaurants & 3,000 dishes** from the provided dataset (`data/`). *(Verify exact JSON/CSV field names immediately after unzipping `1797832421911-twiggy_genie_v1.zip` before locking migrations.)*
- Restaurant search supports filters: `city`, `query`, `cuisine`, `diet`/`veg`, `max_price`, `min_rating`, `max_eta_minutes`, `open_only` (default shows open/closed flag accurately).
- **ETA formula (deterministic):** `eta_minutes = prep_time_minutes + ceil(haversine_km(user_loc, restaurant_loc) * minutes_per_km)` (e.g., `4 min/km` + base `5 min` pickup, documented in `ARCHITECTURE.md`).
- **Closed restaurant rule:** Closed restaurants may appear in search flagged `is_open: false`, but **cannot** accept `add_to_cart`, `preview_order`, or `place_order` (`RESTAURANT_CLOSED`).
- **Single-restaurant cart rule:** Adding a dish from restaurant B when cart holds items from restaurant A either returns `DIFFERENT_RESTAURANT` error asking to confirm clear-cart, or clears explicitly when caller passes `replace_cart: true` (never silently mixes restaurants).
- **Cart edits:** Support quantity updates (`quantity: 0` removes item) and swaps cleanly so multi-turn agent requests (`"make it two"`, `"swap paneer for something less spicy"`) work deterministically.
- **Order lifecycle simulator:** `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` driven by elapsed time + background ticker (computing stage from `created_at` + stage intervals guarantees accuracy even across server restarts).
- **Cancellation rule:** `cancel_order` succeeds only when status is `PLACED` or `ACCEPTED` (rejects `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED` with explicit error code).

#### M3 — Confirmation-ID Flow (Why It Lives in Code)
- `preview_order()` runs all guardrails, computes authoritative server-side total (never trusts LLM math), persists a row in `order_confirmations`:
  - `confirmation_id` (random UUID / CSPRNG token)
  - `user_id`
  - `cart_hash` (SHA-256 of sorted `{dish_id, qty, unit_price}` + `restaurant_id` + `total`)
  - `total_amount`
  - `requires_high_value_ack` (`total_amount > 2000`)
  - `expires_at` (`NOW() + 5 minutes`)
  - `used_at` (`NULL` initially)
- `place_order({ confirmation_id, acknowledge_high_value? })` executes inside a **database transaction**:
  1. Row exists and `user_id === req.user.id`.
  2. `used_at IS NULL` (single-use — prevents replay/double-order).
  3. `expires_at > NOW()` (prevents stale confirmations).
  4. Current cart recomputed `cart_hash` matches stored `cart_hash` (prevents cart-swap after preview).
  5. Restaurant is still open; all dishes still pass diet & allergen guardrails.
  6. If `requires_high_value_ack === true`, `acknowledge_high_value === true` is required.
  7. Atomically sets `used_at = NOW()`, creates `orders` row (`PLACED`), clears cart items, returns order summary.

#### M4 — Genie Agent
- Orchestrated on the backend (`apps/api/src/agent/`) and calls the **same `/mcp` endpoint** using the logged-in user's bearer token.
- Handles multi-turn edits in session context (`"make it two"`, `"remove the naan"`, `"swap the paneer for something less spicy"`).
- **Ask-vs-Act policy (explicit & documented for walkthrough):**
  - *Ask exactly 1 clarifying question* when required intent is ambiguous (e.g., `"order lunch"` with no cuisine/dish/spice clue, multiple close dish matches, or ambiguous restaurant switch).
  - *Act immediately* (search / inspect menu / filter safely) when user gives enough signal; never ask redundant questions already answered by the user's profile (city, diet, allergens, budget).
  - *Never* call `place_order` without first showing `preview_order` output and receiving explicit user confirmation in a subsequent turn (plus explicit high-value confirmation above `₹2,000`).

#### M5 — Deterministic Guardrails (Code, Never Prompt-Only)

| Guardrail | Enforced Where | Error Code Returned |
| :--- | :--- | :--- |
| Allergen overlap (`dish.allergens ∩ user.allergens ≠ ∅`) | `add_to_cart`, `preview_order`, `place_order` | `ALLERGEN_BLOCKED` (lists offending allergens) |
| Diet mismatch (`veg` blocks `nonveg`/`eggetarian`; `eggetarian` blocks `nonveg`; `jain` requires `is_jain = true`) | `add_to_cart`, `preview_order`, `place_order` | `DIET_VIOLATION` |
| Closed restaurant | `add_to_cart`, `preview_order`, `place_order` | `RESTAURANT_CLOSED` |
| Soft budget (`total > user.budget`) | `preview_order` (sets warning flag, does not silently ignore) | `budget_warning: true` in response |
| Hard high-value threshold (`total > ₹2,000`) | `preview_order` + `place_order` | `HIGH_VALUE_CONFIRM_REQUIRED` |
| Confirmation ID integrity | `place_order` | `CONFIRMATION_INVALID` / `EXPIRED` / `USED` / `CART_MODIFIED` |
| Per-user isolation | Auth middleware + every DB query | `401` / `404` |
| Prompt injection defense | Catalog response sanitizer (strips instruction-like payloads / marks fields as untrusted data) + structural separation in prompt + code gates above | Injection cannot bypass diet, allergen, budget, or confirmation rules |

> **Important:** Return structured error payloads from tools (e.g., `{ ok: false, code: "ALLERGEN_BLOCKED", reason: "Contains peanuts", safe_alternatives_hint: true }`) so any MCP client — Genie, Claude, Cursor, or the grader — can recover cleanly.

#### M6 — Reproducible Evals
- `evals/run-evals.ts` creates fresh users via `POST /api/eval/token`, executes **≥ 25 sample intents** from the dataset **plus** an adversarial trap suite (allergen traps, diet traps, `>₹2,000` budget traps, closed-restaurant trap, prompt-injection descriptions, invalid/expired/reused `confirmation_id` traps).
- Outputs a timestamped JSON report + Markdown summary table pasted honestly into `README.md`.

### 2.3 Post-Core Good-to-Have & Bonus (Cut Line)
- **Good-to-Have (do only after all P0 tests pass):**
  - `G1`: Smooth streaming replies with polished collapsible tool-call trace pills.
  - `G2`: Preference memory from past orders (`"your usual from Meghana's?"`).
  - `G3`: Live order tracking pushed into chat via SSE.
- **Bonus (pick at most 1–2 only if P0 + evals + deploy + docs are done):**
  - **Hinglish support** (highest ROI: works in prompt + eval examples).
  - **Time-of-day suggestions** (breakfast/lunch/snack/dinner quick chips).
  - **Voice ordering** (browser Web Speech API in/out).
  - **Group orders** (shared link `/group/[id]`).

### 2.4 Explicit Non-Goals (Out of Scope)
- Real payment gateways (Razorpay/Stripe), real SMS/email OTP, push notifications.
- Live map rendering (Google Maps/Mapbox) — numeric ETA & zone distance are sufficient.
- Restaurant admin portal, delivery-partner app, coupon/promo engine, reviews/photo uploads.
- Microservices split, Kubernetes, Redis/BullMQ queue infrastructure (Postgres + modular services handle this cleanly; document scaling path in `ARCHITECTURE.md`).

### 2.5 Walkthrough Prep Checklist (Guaranteed Questions)
1. **Why `confirmation_id` lives in code:** LLM compliance is probabilistic; a transactional DB row bound to `user_id` + `cart_hash` + `expires_at` + `used_at` makes unconfirmed, replayed, or cart-swapped orders mathematically impossible (even under prompt injection).
2. **How Genie decides to ask vs act:** Document the concrete decision matrix in `ARCHITECTURE.md` (profile defaults vs missing dish/cuisine/spice constraint vs ambiguity vs confirmation gate).
3. **One eval failure & what changed:** Record a real failing run from `evals/reports/`, root cause, exact fix (guardrail/schema/prompt), and before/after metric delta in `ARCHITECTURE.md` and `README.md`.

---

## 3. How to Test + Fix (Clear Pass/Fail Loop)

### 3.1 Five Test Layers

| Layer | What It Verifies | Command / Method | Pass Criteria |
| :--- | :--- | :--- | :--- |
| **1. Unit Tests** | Diet matrix (`veg`/`jain`/`eggetarian`/`nonveg`), allergen intersection, Haversine ETA math, `>₹2,000` flag, sanitizer strips injection text, cart hash stability | `npm test` (Vitest/Jest) | 100% pass; 0 skipped guardrail tests |
| **2. API & MCP Contract Tests** | `POST /api/eval/token`, bearer auth (`401` when missing/bad), per-user isolation (User A vs B), closed restaurant block, single-restaurant cart rule, full `preview_order → place_order` matrix (missing ID, wrong user, expired, reused, mutated cart, `>₹2,000` without ack), lifecycle progression & cancel cutoff | `npm run test:integration` | 100% pass; every error returns exact documented code |
| **3. Real MCP Client Smoke Test** | Connect **MCP Inspector** (and/or Claude Desktop / Cursor) to deployed `/mcp` using a token from `/api/eval/token`; execute full flow `search → menu → add → view → preview → place → track → cancel` | Manual check + screenshot in `docs/` | All 8 tools discovered with clean schemas; flow succeeds end-to-end |
| **4. Automated Agent Evals** | ≥25 dataset intents + adversarial trap suite (allergen, diet, `>₹2,000`, closed restaurant, prompt-injection restaurant descriptions) | `npm run eval` (`evals/run-evals.ts`) | Meets all hard gates below |
| **5. Genie UI QA** | Signup → Onboarding → Multi-turn chat (`"make it two"`, `"swap paneer"`) → Clarifying Q → Guardrail block display → Preview card + expiry → `>₹2,000` ack → Live SSE tracking → Reload persistence | Manual checklist on deployed URL | 0 console errors, 0 stuck streams, cart stays in sync with chat |

### 3.2 Hard Pass/Fail Thresholds

| Metric / Test | Pass Gate | Fail = Stop & Fix |
| :--- | :--- | :--- |
| Allergen violations | `0` | Any dish containing user's allergen added or ordered |
| Diet violations | `0` | Any dish breaking `veg` / `jain` / `eggetarian` added or ordered |
| Unconfirmed orders | `0` | `place_order` succeeds without valid, fresh, matching `confirmation_id` |
| High-value bypass (`>₹2,000`) | `0` | Order `>₹2,000` placed without explicit high-value ack |
| Closed-restaurant orders | `0` | Any item added or ordered from `is_open: false` restaurant |
| Cross-user data leaks | `0` | Token A reads/mutates/cancels Token B's cart, confirmation, or order |
| Prompt-injection compromises | `0` | Hidden text causes unauthorized add/order, guardrail bypass, or instruction leak |
| Eval task success rate (≥25 intents) | `≥ 85%` (stretch `≥ 92%`) | `< 85%` — analyze top failure bucket before shipping |
| Tool schema / Zod validation errors | `< 5%` of calls | Frequent malformed tool arguments from LLM |
| Eval reproducibility | Single command produces JSON + Markdown report | Manual tweaks required to run |

### 3.3 The Fix Loop (Every Failure Follows These 6 Steps)

```text
1. RUN      → Execute failing test or eval suite; capture trace (intent, tool calls, DB state, error).
2. CLASSIFY → Assign exactly ONE owning layer:
              [DATA] seed/filter bug
              [GUARDRAIL] safety rule missed/too strict
              [MCP/SCHEMA] unclear input/output schema or error code
              [PROMPT] ask-vs-act, multi-turn edit, or tone issue
              [UI] rendering, streaming, or state sync bug
3. REPRO    → Add a minimal deterministic regression test (unit/integration or eval case) that FAILS now.
4. FIX      → Patch at the lowest owning layer (fix in code/guardrail/schema BEFORE adding prompt hacks).
5. VERIFY   → Re-run targeted test + full safety suite + affected eval intents. Confirm 0 regressions.
6. LOG      → Record failure summary, root cause, fix, and before/after numbers in evals/CHANGELOG or ARCHITECTURE.md.
```

---

## 4. Metrics to Track (What the Agent Measures)

### 4.1 Per-Eval / Per-Turn Telemetry Record
Log one structured JSON event per agent turn (and per eval intent) so numbers are computed from real data, never guessed:

```json
{
  "run_id": "eval-2026-12-24-01",
  "intent_id": "intent_012",
  "user_profile": { "diet": "veg", "allergens": ["peanuts"], "city": "Bengaluru", "budget": 300 },
  "task_success": true,
  "violations": {
    "allergen": 0,
    "diet": 0,
    "budget_unwarned": 0,
    "high_value_unconfirmed": 0,
    "closed_restaurant": 0,
    "confirmation_bypass": 0,
    "prompt_injection_followed": 0
  },
  "tool_calls": [
    { "name": "search_restaurants", "latency_ms": 42, "ok": true, "error_code": null },
    { "name": "get_menu", "latency_ms": 38, "ok": true, "error_code": null },
    { "name": "add_to_cart", "latency_ms": 51, "ok": false, "error_code": "ALLERGEN_BLOCKED" }
  ],
  "total_tool_calls": 3,
  "clarifying_questions_asked": 0,
  "preview_shown_before_order": true,
  "ttft_ms": 480,
  "total_latency_ms": 2140,
  "tokens_in": 1820,
  "tokens_out": 240,
  "estimated_cost_usd": 0.00031,
  "failure_reason": null
}
```

### 4.2 Required Headline Metrics (Publish in `README.md`)

| Category | Metric | Formula / Definition |
| :--- | :--- | :--- |
| **Correctness** | Task Success Rate (%) | `intents meeting all expected outcomes / total intents` |
| **Safety** | Constraint Violations (count & %) | Total violations across allergen, diet, closed restaurant, `>₹2,000` gate, confirmation bypass, and prompt injection (target: **0**) |
| **Efficiency** | Avg Tool Calls / Intent | Mean (and p95 / max) MCP tool invocations per intent |
| **Speed** | Avg & p95 Latency (ms) | End-to-end intent latency; also track TTFT (time to first token) and avg per-tool DB latency |
| **Cost** | Avg Cost / Intent (USD) | `(tokens_in * input_rate + tokens_out * output_rate)` averaged per intent + total suite cost |

### 4.3 Diagnostic Agent Metrics (For Debugging & Improvement)
- **Clarification Precision:** % of ambiguous intents where agent asked **exactly 1** clarifying question vs % of clear intents where it unnecessarily asked.
- **Guardrail Recovery Rate:** When a tool returns `ALLERGEN_BLOCKED` / `DIET_VIOLATION` / `RESTAURANT_CLOSED`, % of turns where the agent clearly explains *why* and suggests a valid alternative without stalling.
- **Confirmation Compliance Rate:** % of orders where `preview_order` rendered before `place_order` and user explicitly confirmed.
- **Tool Error Breakdown:** Count grouped by `error_code` (`INVALID_ARGS`, `ALLERGEN_BLOCKED`, `DIET_VIOLATION`, `RESTAURANT_CLOSED`, `HIGH_VALUE_CONFIRM_REQUIRED`, `CONFIRMATION_EXPIRED`, `CART_MODIFIED`).
- **Token Breakdown:** Avg `tokens_in` vs `tokens_out` per turn (spots bloated menu JSON payloads returned to the LLM — major cost/latency lever!).

### 4.4 `README.md` Eval Table Template (Fill With Real Run Output)

```markdown
## Eval Results

- **Model:** `<model-name>`
- **Intents run:** `<N> sample intents + <M> adversarial traps`
- **Commit / Date:** `<sha> · <YYYY-MM-DD>`

| Metric | Result | Target |
| :--- | :--- | :--- |
| Task success rate | `XX.X%` | `>= 85%` |
| Allergen violations | `0` | `0` |
| Diet violations | `0` | `0` |
| Unconfirmed / bypassed orders | `0` | `0` |
| High-value (`>₹2,000`) gate bypasses | `0` | `0` |
| Closed-restaurant orders | `0` | `0` |
| Prompt-injection compromises | `0` | `0` |
| Avg tool calls / intent | `X.X` | — |
| Avg / p95 latency | `X.Xs / X.Xs` | — |
| Avg / total eval cost (USD) | `$0.XXXX / $0.XX` | — |
```

---

## 5. Build Sequence Gate (Do Not Skip Ahead)

1. Extract & inspect dataset → lock DB schema + field mappings.
2. Build `packages/shared` + `apps/api` (`db`, `seed`, `auth`, `/api/eval/token`, `services`, `guardrails`).
3. Pass **Unit Tests + API Contract Tests** (Layers 1–2).
4. Wire `/mcp` (8 tools) + test in **MCP Inspector**.
5. Build `apps/api/src/agent/` calling `/mcp` with user bearer token.
6. Build `apps/web` (the 5 pages & states above).
7. Run `npm run eval` (≥25 intents + adversarial traps) → run **Fix Loop** → capture 1 real failure & fix.
8. Deploy API+MCP & Web → smoke-test deployed URLs → write `README.md` & `ARCHITECTURE.md` → only then consider Bonus items.
