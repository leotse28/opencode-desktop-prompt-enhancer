import { Plugin } from "@opencode/plugin";
import type { SystemPart } from "@opencode/ai/effect";

/**
 * Runtime language guard.
 *
 * The desktop/runtime may inject a reasoning-language directive into user
 * messages. That directive is already a decision, not a question for the
 * model. Without an explicit system-level statement, subagents can mistake it
 * for a conflict and spend turns re-selecting a language.
 *
 * This text is appended to the assembled system instructions for every agent
 * loop request (primary agents, subagents, and tool continuations). It does not
 * replace any agent's own system prompt.
 */
export const LANGUAGE_GUARD = [
  "When a runtime reasoning-language directive is present, language selection is already resolved; applying it is not a task to re-open.",
  "Apply such a directive directly and silently: do not choose, confirm, re-evaluate, or report a language conflict for an already-resolved directive, and never spend a turn re-litigating it.",
  "This does not block an explicit user-facing language setup flow when no selection has been made.",
  "Subagents follow the same resolved language policy as the parent session; do not re-litigate it.",
  "For visible replies, use the language of the user's latest message unless the user explicitly asks otherwise.",
].join(" ");

/** Append the guard once, preserving every existing system part. */
export function appendLanguageGuard(system: readonly SystemPart[]): SystemPart[] {
  if (system.some((part) => part.type === "text" && part.text === LANGUAGE_GUARD)) {
    return [...system];
  }
  return [...system, { type: "text", text: LANGUAGE_GUARD }];
}

export default Plugin.define({
  id: "opencode-desktop-prompt-enhancer",
  async setup(ctx) {
    const registration = await ctx.session.hook("context", (event) => {
      event.system = appendLanguageGuard(event.system);
    });
    return () => registration.dispose();
  },
});
