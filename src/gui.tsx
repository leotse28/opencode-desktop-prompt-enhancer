import { Command, ComposerPill, Plugin, Store, createKeyed } from "@opencode/plugin/gui";
import type { ComposerPill as ComposerPillDef } from "@opencode/plugin/gui";
import { Schema } from "effect";
import { createSignal } from "solid-js";

/**
 * Desktop GUI plugin: enhance the routed session's composer draft using the
 * composer's model. Reads the draft as plain text (mentions stay `@text`,
 * attachments are not read), and replaces the draft automatically once the
 * model returns (no confirmation step). Never sends the prompt; the user
 * reviews and sends.
 *
 * Two rewrite styles, matching the Rune plugin:
 * - "classic": Goal / Context / Constraints / Output Requirements.
 * - "guided": Goal / Context / Done Looks Like / Avoid / Check Your Work,
 *   ending with an instruction for the target agent to ask up to five
 *   clarifying questions before starting.
 *
 * Triggers and safety nets:
 * - `/enhance` and `/enhance2` slash/palette commands, plus an "Enhance" and
 *   an "Enhance 2" pill button;
 * - output language control (`/enhance-lang auto|zh|en`, remembered);
 * - an "Undo" pill and `/enhance-undo` restore the pre-enhance draft, per
 *   session (last run only);
 * - the whole run is bound to the session it started in: if the user switches
 *   sessions while it runs, the finished result is kept per-session and
 *   delivered when the user returns to the original session (never written
 *   into another session's draft);
 * - replacement is fully automatic: no confirmation dialog; undo (toast
 *   action / pill / command) is the safety net;
 * - failures surface the underlying reason in the toast, with connection-level
 *   and gateway failures named in plain language.
 */

export type Language = "auto" | "zh" | "en";
export type Mode = "classic" | "guided";

const Prefs = Schema.Struct({
  language: Schema.Literals(["auto", "zh", "en"]),
});

// The plugin runs in a renderer without DOM/Node typings; the host provides
// the timer globals.
declare const setTimeout: (handler: () => void, timeout?: number) => unknown;

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Extracts a human-readable reason from anything thrown (ClientError, declared API error, plain Error, string). */
export function errorMessage(e: unknown): string {
  const raw =
    e instanceof Error
      ? (e.message ?? "").trim() || e.name
      : typeof e === "string"
        ? e.trim()
        : e === undefined || e === null
          ? "unknown error"
          : String(e ?? "");
  const oneLine = raw.replace(/\s+/g, " ");
  return oneLine.length > 200 ? `${oneLine.slice(0, 197)}…` : oneLine;
}

/** Pure prompt builder: draft + language + style → structured model prompt. */
export function buildPrompt(draft: string, language: Language = "auto", mode: Mode = "classic"): string {
  const lines: string[] = [
    "You are a prompt engineer for coding agents. Rewrite the user's draft below into a precise, self-contained instruction that an AI coding agent can execute directly.",
    "Preserve the user's intent and language, make the goal and constraints explicit, and do not invent requirements, file paths, or facts.",
  ];
  if (language === "zh") {
    lines.push("Write the rewritten prompt in Simplified Chinese.");
  } else if (language === "en") {
    lines.push("Write the rewritten prompt in English.");
  } else {
    lines.push(
      "Write the rewritten prompt in the same language as the dominant language of the draft.",
    );
  }
  if (mode === "guided") {
    lines.push(
      "Structure the rewritten prompt with exactly these five sections, in this order, each starting with its header on its own line:",
    );
    lines.push("## Goal");
    lines.push("## Context");
    lines.push("## Done Looks Like");
    lines.push("## Avoid");
    lines.push("## Check Your Work");
    lines.push(
      "Fill each section with concise prose or bullets; omit a section's content only when it genuinely does not apply, leaving its header in place.",
    );
    lines.push(
      "In Goal, state what is wanted and why it matters. In Context, name who this is for, what already exists, and which files to read first. In Done Looks Like, spell out the exact expected output, its format and its length. In Avoid, list mistakes to watch out for and unwanted behavior. In Check Your Work, say how to test the result before delivering it.",
    );
    lines.push(
      "End the rewritten prompt with this line on its own line: Before you start, ask me up to five questions about anything unclear.",
    );
  } else {
    lines.push(
      "Structure the rewritten prompt with exactly these four sections, in this order, each starting with its header on its own line:",
    );
    lines.push("## Goal");
    lines.push("## Context");
    lines.push("## Constraints");
    lines.push("## Output Requirements");
    lines.push(
      "Fill each section with concise prose or bullets; omit a section's content only when it genuinely does not apply, leaving its header in place.",
    );
  }
  lines.push("Return only the rewritten prompt (the sections above), with no preamble, commentary, or code fences.");
  lines.push("", "---", draft, "---");
  return lines.join("\n");
}

/**
 * Pure undo decision (separated like buildPrompt): undo state is kept per
 * session, so the only question is whether this session has an entry. Host
 * I/O — the composer write and toasts — stays with the caller inside setup.
 */
export function undoAction(
  original: string | undefined,
): { action: "empty" } | { action: "restore"; original: string } {
  if (original === undefined) {
    return { action: "empty" };
  }
  return { action: "restore", original };
}

/**
 * Connection-level failures (the request never completed) mapped to a cause a
 * user can act on: socket codes, the browser's "Failed to fetch", and Node's
 * "fetch failed".
 */
const NETWORK_ERRORS: ReadonlyArray<{ code: string; cause: string }> = [
  { code: "ECONNRESET", cause: "The connection was closed before the request finished." },
  { code: "ECONNREFUSED", cause: "The server refused the connection." },
  { code: "EHOSTUNREACH", cause: "The server could not be reached." },
  { code: "ENETUNREACH", cause: "The network could not be reached." },
  { code: "ETIMEDOUT", cause: "The connection timed out." },
  { code: "EAI_AGAIN", cause: "The server address could not be resolved - check the network or DNS." },
  { code: "ENOTFOUND", cause: "The server address could not be resolved - check the network or DNS." },
  { code: "EPROTO", cause: "The secure connection could not be established." },
  { code: "CERT", cause: "The secure connection could not be verified." },
];

export function networkCause(message: string): string | null {
  const raw = message;
  for (const entry of NETWORK_ERRORS) {
    if (raw.includes(entry.code)) {
      return entry.cause;
    }
  }
  if (
    /failed to fetch|networkerror|network error|fetch failed|socket connection|connection closed|connection error|load failed/i.test(
      raw,
    )
  ) {
    return "The network request did not complete.";
  }
  return null;
}

/** The HTTP status a ClientError carries in its message, when it has one. */
export function statusOf(e: unknown): number | undefined {
  const raw = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  const match = /UnexpectedStatus:\s*(\d{3})/.exec(raw) ?? /\bHTTP\s*(\d{3})\b/.exec(raw);
  return match === null ? undefined : Number(match[1]);
}

/** Gateway answers mean the path to the model is down, not the plugin. */
export function gatewayCause(status: number | undefined): string | null {
  if (status === 502) return "The server gateway returned an error.";
  if (status === 503) return "The server is temporarily unavailable.";
  if (status === 504) return "The server gateway timed out.";
  return null;
}

/** Reads the generated text from the endpoint's payload, tolerating both shapes. */
export function responseText(payload: unknown): string {
  if (payload === null || typeof payload !== "object") {
    return "";
  }
  const body = payload as { text?: unknown; data?: unknown };
  if (typeof body.text === "string") {
    return body.text;
  }
  if (typeof body.data === "string") {
    return body.data;
  }
  if (body.data !== null && typeof body.data === "object") {
    const nested = (body.data as { text?: unknown }).text;
    if (typeof nested === "string") {
      return nested;
    }
  }
  return "";
}

export default Plugin.define({
  i18n: {
    en: {
      "enhance.title": "Enhance prompt",
      "enhance.description": "Rewrite the draft as a precise, self-contained instruction an AI coding agent can execute.",
      "enhance.title2": "Enhance prompt (guided)",
      "enhance.description2": "Rewrite the draft as a guided instruction: Goal, Context, Done Looks Like, Avoid, Check Your Work - the target agent asks up to five clarifying questions before starting.",
      "enhance.pill": "Enhance",
      "enhance.pill2": "Enhance 2",
      "enhance.pill.busy": "Enhancing…",
      "enhance.empty": "Nothing to enhance yet — write a draft first.",
      "enhance.model-unavailable": "Could not determine the model for the current prompt.",
      "enhance.empty-result": "The model returned no usable text.",
      "enhance.failed": "Prompt enhancement failed.",
      "enhance.network-failed": "Prompt enhancement failed — network problem.",
      "enhance.write-failed": "The enhanced text could not be written into the composer.",
      "enhance.held": "Enhanced — it will be delivered when you return to the original session.",
      "enhance.delivered": "Enhanced prompt delivered.",
      "enhance.delivered.description": "The draft you enhanced before switching has been restored here.",
      "enhance.switched": "You switched sessions while enhancing — the result was discarded to protect the other draft.",
      "enhance.done": "Prompt enhanced.",
      "enhance.undo.title": "Undo enhance",
      "enhance.undo.description": "Restore the draft from before the last enhancement.",
      "enhance.undo.pill": "Undo",
      "enhance.undo.done": "Draft restored.",
      "enhance.undo.empty": "Nothing to undo — no enhancement in this session yet.",
      "enhance.lang.title": "Enhance: set output language",
      "enhance.lang.description": "Choose the rewritten prompt's language: auto (follow the draft), zh or en",
      "enhance.lang.usage": "Usage: /enhance-lang auto|zh|en",
      "enhance.lang.current": "current",
      "enhance.lang.set": "Enhance language",
    },
    zh: {
      "enhance.title": "增强提示词",
      "enhance.description": "把草稿改写成清晰、自足、可直接执行的指令。",
      "enhance.title2": "增强提示词（引导式）",
      "enhance.description2": "把草稿改写成引导式指令：Goal、Context、Done Looks Like、Avoid、Check Your Work——执行该提示词的 agent 会先提出最多 5 个澄清问题再开工。",
      "enhance.pill": "增强",
      "enhance.pill2": "增强 2",
      "enhance.pill.busy": "增强中…",
      "enhance.empty": "还没有可增强的内容——先写点草稿吧。",
      "enhance.model-unavailable": "无法确定当前提示词使用的模型。",
      "enhance.empty-result": "模型没有返回可用文本。",
      "enhance.failed": "提示词增强失败。",
      "enhance.network-failed": "提示词增强失败——网络问题。",
      "enhance.write-failed": "增强结果未能写入输入框。",
      "enhance.held": "已增强——切回原会话时会自动放入那个对话框。",
      "enhance.delivered": "增强结果已送达。",
      "enhance.delivered.description": "你切换会话前增强的草稿已恢复到这里。",
      "enhance.switched": "增强期间切换了会话——结果已丢弃，以免写进别的对话框。",
      "enhance.done": "提示词已增强。",
      "enhance.undo.title": "撤销增强",
      "enhance.undo.description": "恢复最近一次增强前的草稿。",
      "enhance.undo.pill": "撤销",
      "enhance.undo.done": "草稿已恢复。",
      "enhance.undo.empty": "没有可撤销的增强——本次会话还没有增强过。",
      "enhance.lang.title": "增强：设置输出语言",
      "enhance.lang.description": "选择改写结果的语言：auto（跟随草稿）、zh 或 en",
      "enhance.lang.usage": "用法：/enhance-lang auto|zh|en",
      "enhance.lang.current": "当前",
      "enhance.lang.set": "增强语言",
    },
  },
  stores: {
    prefs: Store.global(Prefs, { language: "auto" as Language }),
  },
  setup(ctx) {
    // Enhancing state, per session: a run only marks its own session busy, so
    // other sessions' pills stay clickable while the model runs elsewhere.
    // Sessions without a key (the draft screen) share one fallback bucket —
    // Desktop routes at most one draft at a time.
    const [busy, setBusy] = createSignal(new Set<string>());
    const busyKey = (key?: string) => key ?? "__draft__";
    const isBusy = (key?: string) => busy().has(busyKey(key));
    const markBusy = (key: string | undefined, value: boolean) =>
      setBusy((prev) => {
        const k = busyKey(key);
        if (value ? prev.has(k) : !prev.has(k)) return prev;
        const next = new Set(prev);
        if (value) next.add(k);
        else next.delete(k);
        return next;
      });
    // Undo state, per session: each session keeps the draft its own last
    // enhancement replaced, so the Undo pill never answers for another session.
    const undoByKey = new Map<string, string>();
    // Results finished while the user was in another session, keyed by the
    // session they belong to. Delivered when that session is routed again.
    const pending = new Map<string, { original: string; enhanced: string }>();

    const language = () => ctx.stores.prefs.value.language;

    // Watch the routed session: whenever it changes (or returns to a session
    // with a pending result), deliver that session's stored result.
    createKeyed(
      () => ctx.sessions.current()?.key,
      (key) => {
        const held = pending.get(key);
        if (held === undefined) return;
        pending.delete(key);
        const composer = ctx.screen.current()?.composer;
        if (composer === undefined) {
          // Screen not mounted (e.g. Home): put it back for the next visit.
          pending.set(key, held);
          return;
        }
        undoByKey.set(key, held.original);
        composer.setText(held.enhanced);
        ctx.toast.show({
          title: ctx.t("enhance.delivered"),
          description: ctx.t("enhance.delivered.description"),
          variant: "success",
          actions: [{ label: ctx.t("enhance.undo.pill"), run: () => void undo() }],
        });
      },
    );

    // The composer's model catalog loads asynchronously; on a fresh start the
    // picker can be undefined for a moment. Wait briefly for it before giving up.
    // Returns null when the routed session changed while waiting, undefined when
    // no model appeared in time.
    const resolveModel = async (sessionKey: string | undefined) => {
      let model = ctx.screen.current()?.composer.model();
      for (let attempt = 0; model === undefined && attempt < 30; attempt++) {
        await sleep(100);
        if (ctx.sessions.current()?.key !== sessionKey) return null;
        model = ctx.screen.current()?.composer.model();
      }
      return model;
    };

    // The catalog id of nested providers may already carry the provider prefix
    // ("numes/amazon/ergo-1.0:free"); the server wants the bare catalog id.
    const modelRef = (model: { providerID: string; modelID: string; variant?: string }) => {
      const bare = model.modelID.startsWith(model.providerID + "/")
        ? model.modelID.slice(model.providerID.length + 1)
        : model.modelID;
      return {
        id: bare,
        providerID: model.providerID,
        ...(model.variant !== undefined ? { variant: model.variant } : {}),
      };
    };

    const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T> =>
      Promise.race([
        promise,
        new Promise<T>((_, reject) => {
          setTimeout(() => reject(new Error("Timed out after 120 s")), ms);
        }),
      ]);

    type EnhanceResult =
      | { kind: "ok"; text: string }
      | { kind: "empty" }
      | { kind: "unavailable" }
      | { kind: "cancelled" };

    // A "Model not found" answer means the server's catalog has not settled
    // yet: wait and re-resolve a few times instead of failing the run.
    const requestEnhance = async (
      draft: string,
      mode: Mode,
      sessionKey: string | undefined,
    ): Promise<EnhanceResult> => {
      const prompt = buildPrompt(draft, language(), mode);
      for (let triesLeft = 4; triesLeft > 0; triesLeft--) {
        const model = await resolveModel(sessionKey);
        if (model === null) {
          return { kind: "cancelled" };
        }
        if (model === undefined) {
          return { kind: "unavailable" };
        }
        try {
          const generated = await withTimeout(
            ctx.client.experimental.generate.text({ prompt, model: modelRef(model) }),
            120_000,
          );
          const text = responseText(generated).trim();
          return text.length === 0 ? { kind: "empty" } : { kind: "ok", text };
        } catch (e) {
          if (triesLeft > 1 && /model not found/i.test(errorMessage(e))) {
            await sleep(800);
            continue;
          }
          throw e;
        }
      }
      return { kind: "unavailable" };
    };

    // Writes the enhanced text and confirms it landed: the host queues setText,
    // and a session switch between the call and the flush would send the words
    // to another session's composer. A route change parks the result instead.
    const writeEnhanced = async (
      composer: { text(): string; setText(text: string): void },
      sessionKey: string | undefined,
      original: string,
      enhanced: string,
    ): Promise<boolean> => {
      composer.setText(enhanced);
      for (let attempt = 0; attempt < 10; attempt++) {
        await sleep(100);
        if (ctx.sessions.current()?.key !== sessionKey) {
          if (sessionKey !== undefined) {
            pending.set(sessionKey, { original, enhanced });
            ctx.toast.show({ title: ctx.t("enhance.held"), variant: "default" });
          }
          return false;
        }
        if (composer.text() === enhanced) {
          return true;
        }
        if (attempt === 4) {
          composer.setText(enhanced);
        }
      }
      ctx.toast.show({ title: ctx.t("enhance.failed"), description: ctx.t("enhance.write-failed"), variant: "error" });
      return false;
    };

    const enhance = async (mode: Mode = "classic") => {
      // Bind the whole run to the session it starts in: the screen's composer
      // follows whatever session is routed, so every write below must be
      // guarded by this key.
      const sessionKey = ctx.sessions.current()?.key;
      if (isBusy(sessionKey)) return;
      const composer = ctx.screen.current()?.composer;
      if (composer === undefined) {
        ctx.toast.show({ title: ctx.t("enhance.failed"), description: "No active composer", variant: "error" });
        return;
      }
      const draft = composer.text();
      if (!draft.trim()) {
        ctx.toast.show({ title: ctx.t("enhance.empty"), variant: "default" });
        return;
      }
      // The user may start typing while the model runs; only the run itself
      // owns the busy flag, so a second click cannot start a second request.
      markBusy(sessionKey, true);
      try {
        const result = await requestEnhance(draft, mode, sessionKey);
        if (result.kind === "cancelled") {
          // The user left the session while the model catalog was loading:
          // nothing to deliver, and no toast about a run that no longer applies.
          return;
        }
        if (result.kind === "unavailable") {
          ctx.toast.show({ title: ctx.t("enhance.model-unavailable"), variant: "error" });
          return;
        }
        if (result.kind === "empty") {
          ctx.toast.show({ title: ctx.t("enhance.empty-result"), variant: "error" });
          return;
        }
        // Session changed while the model ran: hold the result for the original
        // session instead of writing into the other session's draft.
        if (ctx.sessions.current()?.key !== sessionKey) {
          if (sessionKey !== undefined) {
            pending.set(sessionKey, { original: draft, enhanced: result.text });
            ctx.toast.show({ title: ctx.t("enhance.held"), variant: "default" });
          }
          return;
        }
        const landed = await writeEnhanced(composer, sessionKey, draft, result.text);
        if (!landed) return;
        undoByKey.set(busyKey(sessionKey), draft);
        ctx.toast.show({
          title: ctx.t("enhance.done"),
          variant: "success",
          actions: [{ label: ctx.t("enhance.undo.pill"), run: () => void undo() }],
        });
      } catch (e) {
        const raw = errorMessage(e);
        const cause = gatewayCause(statusOf(e)) ?? networkCause(raw);
        if (cause !== null) {
          ctx.toast.show({
            title: ctx.t("enhance.network-failed"),
            description: cause + " (" + raw + ")",
            variant: "error",
          });
        } else {
          ctx.toast.show({ title: ctx.t("enhance.failed"), description: raw, variant: "error" });
        }
      } finally {
        markBusy(sessionKey, false);
      }
    };

    const undo = async () => {
      const key = busyKey(ctx.sessions.current()?.key);
      const step = undoAction(undoByKey.get(key));
      if (step.action === "empty") {
        ctx.toast.show({ title: ctx.t("enhance.undo.empty"), variant: "default" });
        return;
      }
      const composer = ctx.screen.current()?.composer;
      if (composer === undefined) {
        ctx.toast.show({ title: ctx.t("enhance.failed"), description: "No active composer", variant: "error" });
        return;
      }
      undoByKey.delete(key);
      composer.setText(step.original);
      ctx.toast.show({ title: ctx.t("enhance.undo.done"), variant: "success" });
    };

    ctx.add(Command, (): Command => ({
      id: "enhance",
      get title() {
        return ctx.t("enhance.title");
      },
      get description() {
        return ctx.t("enhance.description");
      },
      get enabled() {
        return !isBusy(ctx.sessions.current()?.key);
      },
      section: "prompt",
      slash: { name: "enhance" },
      run: () => enhance("classic"),
    }));

    ctx.add(Command, (): Command => ({
      id: "enhance2",
      get title() {
        return ctx.t("enhance.title2");
      },
      get description() {
        return ctx.t("enhance.description2");
      },
      get enabled() {
        return !isBusy(ctx.sessions.current()?.key);
      },
      section: "prompt",
      slash: { name: "enhance2" },
      run: () => enhance("guided"),
    }));

    ctx.add(Command, (): Command => ({
      id: "enhance-undo",
      get title() {
        return ctx.t("enhance.undo.title");
      },
      get description() {
        return ctx.t("enhance.undo.description");
      },
      section: "prompt",
      slash: { name: "enhance-undo" },
      run: () => undo(),
    }));

    ctx.add(Command, (): Command => ({
      id: "enhance-lang",
      get title() {
        return ctx.t("enhance.lang.title");
      },
      get description() {
        return ctx.t("enhance.lang.description");
      },
      section: "prompt",
      slash: { name: "enhance-lang", arguments: true },
      run: (input?: string) => {
        const value = (input ?? "").trim();
        if (value !== "auto" && value !== "zh" && value !== "en") {
          ctx.toast.show({
            title: ctx.t("enhance.lang.usage"),
            description: ctx.t("enhance.lang.current") + ": " + String(language()),
            variant: "error",
          });
          return;
        }
        ctx.stores.prefs.set({ language: value });
        ctx.toast.show({ title: ctx.t("enhance.lang.set") + ": " + value, variant: "success" });
      },
    }));

    ctx.add(ComposerPill, (): ComposerPillDef => ({
      id: "enhance",
      show: () => ({
        icon: "prompt",
        get label() {
          return isBusy(ctx.sessions.current()?.key)
            ? ctx.t("enhance.pill.busy")
            : ctx.t("enhance.pill");
        },
        run: () => void enhance("classic"),
      }),
    }));

    ctx.add(ComposerPill, (): ComposerPillDef => ({
      id: "enhance2",
      show: () => ({
        icon: "prompt",
        get label() {
          return isBusy(ctx.sessions.current()?.key)
            ? ctx.t("enhance.pill.busy")
            : ctx.t("enhance.pill2");
        },
        run: () => void enhance("guided"),
      }),
    }));

    ctx.add(ComposerPill, (): ComposerPillDef => ({
      id: "enhance-undo",
      show: () => ({
        icon: "outline-undo",
        label: ctx.t("enhance.undo.pill"),
        run: () => void undo(),
      }),
    }));
  },
});
