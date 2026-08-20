---
description: Run the full 5-agent QA sweep on Aurora and produce a gate verdict
argument-hint: [diff | full | <path>]
---

Run a complete QA sweep of Aurora using the five QA subagents. Do not fix application code during the sweep — findings only.

## 1. Scope
- `$ARGUMENTS` = `full` → whole project.
- `$ARGUMENTS` = a path → that area only.
- `$ARGUMENTS` = `diff` or empty → changes since the last release tag (fall back to `main`), plus anything those changes touch.

State the chosen scope before starting.

## 2. Edge-case catalog (parallel, all 5 agents)
Before any investigation starts, have all five agents brainstorm edge cases in their own domain, across the WHOLE scoped area — a checklist to investigate against, not findings yet. Launch in parallel:
- `qa-native-purist` — every macOS/Tauri/WKWebView boundary edge case it can think of (window states, permission prompts, signing/entitlement scenarios, focus/blur, multi-display, appearance changes, native-menu interactions), not just ones it's already seen code for.
- `qa-state-warden` — every race/ordering/persistence edge case (concurrent ops on the same id vs. different ids, partial writes, crash-mid-operation, migration from every prior schema version, clock/ordering assumptions).
- `qa-keyboard-zealot` — every input/focus/a11y edge case (every modal × every focus-entry-point, VoiceOver/FKA states, IME/dead-key locales, RTL if applicable, every shortcut × every possible current focus target).
- `qa-profiler` — every perf/longevity edge case (N workspaces/panes/repos at scale, days-long uptime, burst output, many concurrent managed servers, cold vs. warm start, low-memory/low-disk conditions).
- `qa-regression-machine` — every test-coverage/release-gate edge case (flaky-test shapes, what's untestable without a real device/mic/GUI, signing/notarization failure modes, what a `bun test/cargo test` gate structurally cannot catch).

Each agent returns a flat, numbered list (their own ID prefix, e.g. `NAT-EDGE-1`), pure brainstorm — no file:line evidence required yet, no severity, no verification. Explicitly instruct each agent to reach wide (quantity first) rather than to self-filter for plausibility; only actual investigation (next step) will find out which are real.

Consolidate the five lists (dedupe near-duplicates across agents, keep both IDs) into one master edge-case catalog before proceeding. Show this catalog to the user before continuing to investigation, so scope can be adjusted.

## 3. Inspect (parallel)
Launch the same four inspector subagents **in parallel** — this time to actually investigate, using the edge-case catalog from step 2 as their checklist (in addition to their own standing mandate) so the sweep isn't limited to what's already visible in the code:
- `qa-native-purist`
- `qa-state-warden`
- `qa-keyboard-zealot`
- `qa-profiler`

Subagents start with a fresh context — pass them everything they need in the prompt (scope, concrete file paths, recent bug context, AND their slice of the edge-case catalog); do not assume they can see this conversation.

## 4. Consolidate
Merge the four reports. Deduplicate findings that describe the same bug (keep the highest severity, note both IDs). Order: blockers, majors, minors, polish. Cross-check against the step-2 catalog — note which cataloged edge cases were confirmed, refuted, or still `needs-runtime`/unresolved, so nothing quietly falls off the list.

## 5. Automate
Invoke `qa-regression-machine` with every finding marked `Regression: yes`, plus the paths of any scratch tests the State Warden produced. It writes the permanent tests, runs the suite, and returns its gate verdict.

## 6. Report
End with exactly this structure:

```
QA SWEEP — <date> — scope: <scope>
Verdict: GATE PASS | GATE FAIL
Blockers: [...] (or none)
Majors: [...]
Minors/polish: <count> (details in agent reports)
Automated this sweep: <finding-id → test name, ...>
Needs a human at the keyboard: <merged needs-runtime checklist>
```

The needs-runtime checklist matters: it is everything the agents could not verify without a live GUI session (VoiceOver pass, Full Keyboard Access, a real hotkey/menu check). Never mark those as verified.
