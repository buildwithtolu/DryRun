# DryRun

**Commit your mental model before it runs.**

- **Live Demo (Vercel):** https://dryrun-edu.vercel.app/
- **Repository:** https://github.com/buildwithtolu/DryRun

---

## Why DryRun Exists

Modern CS learners pass auto-graders and accept AI-generated code while holding broken runtime mental models. Passive visualizers and IDE debuggers let learners click *Next* and nod ("makes sense") without testing whether they actually understand what happens across stack frames, heap pointers, closures, and async queues.

**DryRun flips passive visualization inside out.** Execution steps smoothly through setup lines and **locks at 2 to 3 high-misconception inflection lines per snippet**:

1. **Predict & Rate Confidence:** Commit both what the runtime will do next and how sure you are (`Guess`, `Unsure`, or `Certain`).
2. **Ghost vs. Actual Divergence:** Wrong predictions compare **What You Predicted** side-by-side against **What Actually Happened**, classify the named CS misconception, flag high-confidence misses as an **Illusion of Competence**, and require a 1-tap causal reflection before resuming.
3. **Unseen Transfer Check:** Each diagnostic module pairs with a structurally disguised follow-up problem testing the same machine rule.
4. **What-If Perturbation:** Flip one line (`var` vs. `let`, `{ ...a }` vs. `structuredClone(a)`, `Promise.then` vs. `setTimeout`) to watch how runtime state diverges.

---

## Curated JavaScript (V8) Curriculum

Every snippet is strictly **8 to 13 lines** with zero vertical scrolling and verified end-to-end against real Node V8 execution (`npm run verify`).

| Module | Part 1: Diagnostic | Part 2: Transfer Check | Named Misconceptions Tested |
| :--- | :--- | :--- | :--- |
| **01 · Recursion** | `trace(2)` suspended frames & LIFO unwinding | `wrap(2)` return-value bubbling | `STACK_COLLAPSE`, `POST_CALL_BLINDNESS`, `BASE_CASE_OVERWRITE` |
| **02 · References** | Aliasing, reassignment & shallow `{ ...a }` spread | Function parameter pass-by-value reference | `COPY_ON_ASSIGN`, `REASSIGN_MUTATES_ORIGIN`, `SHALLOW_CLONE_ILLUSION` |
| **03 · Closures** | `for (var i = ...)` shared loop binding | `makeAdder` isolated factory vs. shared outer state | `DEFINITION_SNAPSHOT`, `SHARED_LOOP_BINDING`, `ISOLATED_COUNTER_CONFUSION` |
| **04 · Event Loop** | Call Stack vs. Microtask vs. Macrotask priority | `async / await` microtask continuation scheduling | `SYNC_OVER_ASYNC`, `ZERO_DELAY_IMMEDIATE`, `MACRO_BEFORE_MICRO` |

*Total:* **4 modules · 8 paired challenges · 18 gated checkpoints · 4 What-If perturbations**.

---

## Architecture & Verification

```text
DryRun/
├── packages/engine/         # Pure zero-I/O TypeScript core (types, differ, runner, diagnostics, curriculum)
├── scripts/verify.ts        # 2-stage Sandboxed Node VM parity verifier + anti-bias & trace linter
└── apps/web/                # Static Vite + React frontend with localStorage persistence & Diagnostic Report
```

- **Zero-I/O Engine (`@dryrun/engine`):** Enforced at compile time (`"lib": ["ES2022"], "types": []`) with zero DOM, timer, network, or LLM runtime dependencies.
- **Language-Agnostic Runtime Contract:** `RuntimeSnapshot`, `GhostDelta`, `runner.ts`, and `diagnostics.ts` do not hardcode JavaScript syntax and can support Python, Java, or C curriculum packs without rewriting UI state or telemetry math.
- **Separated Evaluation Metrics:** Computed from immutable first-attempt records (`Execution Accuracy`, `Illusion of Competence` count/rate, Brier-style `Confidence Calibration` + bias, 2x2 Quadrant, and `Diagnostic -> Transfer` repair status), tracked separately from practice retries (`Latest Practice Accuracy`).

---

## Local Quickstart & Verification

Requirements: **Node.js 20+** and **npm 10+**.

```bash
git clone https://github.com/buildwithtolu/DryRun.git
cd DryRun
npm install
npm run typecheck
npm run verify
npm run dev
```

Build the static production bundle (`apps/web/dist`):

```bash
npm run build
```

---

## AI Usage Disclosure

Built for ConstructEd 2026. AI coding assistance (Gemini via Antigravity) was used to accelerate TypeScript engine scaffolding, Vite/React UI implementation, unit tests, and automated browser QA checks. All execution traces, checkpoint truths, and misconception labels are deterministically verified against real V8 execution via `npm run verify` with zero runtime LLM calls.

## License

See [LICENSE](./LICENSE) for full MIT License terms.
