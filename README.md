# opencode-desktop-prompt-enhancer

[English](README.md) | [简体中文](README.zh.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md)

OpenCode **Desktop** GUI plugin (experimental channel) plus a server-side runtime guard. It rewrites the draft in the session composer into a clearer, more actionable prompt using the **current model** — in two styles, a four-section instruction or a guided five-section one — and stops agent reasoning-language selection from being re-litigated.

## What it does

- **Enhance** — `/enhance` or the **Enhance** pill above the composer. Reads the current draft as plain text (`@text` mentions are read; attachments are not), rewrites it with the composer's current model, and writes the result straight back into the composer. No preview or confirmation dialog.
- **Enhance 2 (guided)** — `/enhance2` or the **Enhance 2** pill. The rewrite uses five sections — `## Goal`, `## Context`, `## Done Looks Like`, `## Avoid`, `## Check Your Work` — and ends with a line asking the target agent to put up to five clarifying questions before starting.
- **Fixed section output** — the classic style always uses `## Goal`, `## Context`, `## Constraints`, `## Output Requirements`, in that order, so downstream agents can parse it.
- **Undo** — the toast action, the **Undo** pill, or `/enhance-undo` restores the pre-enhancement draft. Most recent enhancement per session; cleared on plugin reload.
- **Session binding and cross-session delivery** — a run belongs to the session it started in. If you switch away while the model runs, the result is parked in memory for that session and written into the composer automatically when you return. It never lands in another session's draft; undo is kept per session too.
- **Per-session in-flight state** — only the session that is enhancing has its commands and pills disabled; other sessions stay usable.
- **Language control** — output language follows the draft by default; `/enhance-lang auto|zh|en` selects it, and the choice is persisted.
- **Model readiness** — waits briefly for the composer's model catalog on first use, and retries a "Model not found" answer a few times while the server catalog settles.
- **Server-side reasoning-language guard** — appends one system-level instruction to every agent-loop request (primary agents, subagents, tool continuations). Existing system parts are preserved and the append is idempotent.
- **Concrete failure reasons** — a failed run shows the underlying reason (for example `UnexpectedStatus: 502`) in the toast; connection-level and gateway failures are named in plain language with the raw error kept as detail.
- **Never sends** — the prompt stays in the composer for you to review and send.

## Requirements

- OpenCode Desktop **2.2.6** — the desktop runtime provides `@opencode/plugin/gui`; types were verified against 2.2.6.
- The server guard uses `@opencode/plugin` **2.3.0**.
- Both `dist/server.js` and `dist/gui-experimental.cjs` were smoke-tested loading under Desktop CLI **2.4.3**.
- The GUI plugin channel is still marked **experimental** in the 2.2 series and may change between minor versions; build and mount against your local version.

## Installation

### Option 1 — install from GitHub (recommended; ships the prebuilt bundle)

```sh
opencode plugin add github:leotse28/opencode-desktop-prompt-enhancer
```

Or add it to the **global** `~/.config/opencode/opencode.json` (Desktop reads only this file):

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["github:leotse28/opencode-desktop-prompt-enhancer"]
}
```

> Some older OpenCode V2 builds handle the `github:` spec unreliably; if installation fails, use Option 2.

### Option 2 — build from source

```sh
git clone https://github.com/leotse28/opencode-desktop-prompt-enhancer.git
cd opencode-desktop-prompt-enhancer
npm install       # build dependencies
npm run typecheck # type check
npm run build     # produces dist/server.js and dist/gui-experimental.cjs
# after editing source: npm run dev (vite build --watch)
```

Then add the clone's **absolute path** to the `plugins` array in the global `~/.config/opencode/opencode.json`:

```jsonc
{ "plugins": ["C:/Users/BY/OpencodeProjects/opencode-desktop-prompt-enhancer"] }
```

Relative paths resolve against the config file's directory; absolute paths are used as-is. If the command does not appear, restart Desktop, or check load state, toggles and Reload under Settings > Extensions > Plugins.

## Usage

| Trigger | What it does |
|---|---|
| `/enhance` | Rewrite the current draft (four sections) |
| **Enhance** pill | Same as `/enhance`; the label becomes "Enhancing…" while the run is in flight |
| `/enhance2` | Rewrite the current draft in the guided five-section style |
| **Enhance 2** pill | Same as `/enhance2`; the label becomes "Enhancing…" while the run is in flight |
| `/enhance-undo` | Restore the draft from before the last enhancement |
| **Undo** pill | Same as `/enhance-undo` |
| `/enhance-lang auto\|zh\|en` | Choose the rewritten prompt's language and remember it |
| Toast "Undo" action | Restore after a successful replacement |

An empty draft shows guidance instead of an error. If no model can be resolved, or the model returns no usable text, the draft is left untouched and a toast explains why.

## Behavior boundaries (design trade-offs)

- **Replaces the draft in place, never sends.** The decision stays with you; since v0.3.1 replacement is fully automatic, and undo is the safety net.
- Reads and writes only the composer of the **currently routed session**. Home, the drafts page and subagent sessions have no composer; that is reported honestly, never guessed.
- **Cross-session delivery is in memory.** A parked result survives session switches but not a plugin reload or app restart.
- Enhancement calls the desktop's built-in stateless generation endpoint (`experimental.generate.text`, arguments `{prompt, model}`) with the model from `composer.model()`. The endpoint is **experimental** and billed to your configured model and quota.
- Draft and generated text live only in memory and are never persisted. The only persisted setting is the language choice.
- Not implemented: multi-step undo history (most recent only), a settings UI, and auto-enhance on session-switch events (the host exposes no switch-event subscription; today the feature is "deliver across sessions", not "trigger on switch").

## Version history

| Version | Highlights |
|---|---|
| v0.5.0 | Enhance 2 guided style; `/enhance-lang`; waits for the model catalog and retries "Model not found"; undo kept per session; connection and gateway failures named in plain language; write confirmation |
| v0.4.0 | Server-side language guard: a `context` hook appends a system-level language-resolution instruction for primary agents, subagents and tool continuations |
| v0.3.1 | Fully automatic replacement: preview dialog removed, result written straight into the composer |
| v0.3.0 | Cross-session delivery: switch away mid-enhancement, the result is parked and written back on return |
| v0.2.1 | Extra instruction removed; failure toast shows the concrete reason; session binding prevents mis-delivery; structured four-section output |
| v0.2.0 | Undo, extra instructions, language control, empty-draft guidance |
| v0.1.0 | First release: `/enhance` command and Enhance button, direct replacement |

## Design record (ADR-lite)

- Context and options: a server plugin exposing the enhancement endpoint over RPC, or the GUI calling the stateless generation endpoint directly; language-loop prevention could live only in prose instructions or in a runtime hook.
- Choice: the GUI handles prompt enhancement; a server `context` hook appends the language-resolution guard without replacing agent prompts.
- Consequences: the GUI still calls `experimental.generate.text` directly; the server hook preserves existing system parts and is idempotent; source edits require a rebuild; the GUI API is experimental and version-coupled.

## Uninstall

Remove the entry from the `plugins` array in `opencode.json` and delete the directory.

## Status (honest mode)

- On 2026-12-05 the three core test scripts pass against the built `dist/`: `test-build-prompt.cjs` (32 assertions), `test-language-guard.cjs` (7 assertions), `test-undo-action.cjs` (4 assertions) — 43 assertions, 0 failures.
- The current tree isolates in-flight state per session, keeps undo per session, and routes the pure decisions through `undoAction`, `networkCause`, `statusOf`, `gatewayCause` and `responseText`; all are covered by the assertions above.
- Desktop CLI 2.4.3 logs show both `dist/server.js` and `dist/gui-experimental.cjs` loading. A live request-level capture of the injected guard was not performed.
- Real Desktop rendering, toasts, model calls and cross-session delivery are **not machine-tested** — there is no GUI automation; they need manual acceptance.
- The test workspace `PromptEnhacerProject/` is listed in `.gitignore`, so a fresh clone does not contain the test scripts and `npm test` cannot run until they are added.
- The guard is defensive: it does not modify the separate local `think-language-temperature` plugin that emits the runtime marker.
- Before loading a local plugin, confirm your Desktop build does not reject third-party GUI plugins (Settings > Extensions > Plugins).