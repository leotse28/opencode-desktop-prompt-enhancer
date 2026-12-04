# opencode-desktop-prompt-enhancer

**English** | [简体中文](#简体中文)

OpenCode **Desktop** GUI plugin (experimental channel) plus a server-side runtime guard: turn a rough draft in the session composer into a clearer, more actionable prompt using the **current model**, and keep agent reasoning-language selection from being re-litigated.

## Usage (v0.4.0)

- **Enhance**: the `/enhance` command or the "Enhance / 增强" button above the composer.
  - Reads the current draft (plain text; `@text` mentions are read, attachments are not) → generates an enhanced version with the current model;
  - **Fully automatic replacement**: the model's result is **written straight into the composer** — no preview/confirm dialog. Regret it? One click on "Undo" in the toast, the "Undo" pill, or `/enhance-undo` restores the original text;
  - **Structured output**: the result is always four sections — `## Goal` / `## Context` / `## Constraints` / `## Output Requirements` — so downstream AI can parse it efficiently;
  - **Session binding & delivery**: the whole enhancement is bound to the session it was started in. If you switch away mid-enhancement the result is **not dropped** — it is parked, bound to the original session, and **written into the composer automatically when you switch back** (with an undo button). It never lands in another session's composer; undo validates the session too;
  - After a successful replacement the toast carries an "Undo" button; `/enhance-undo` or the "Undo / 撤销" button above the composer restores the pre-enhancement text (most recent enhancement only, cleared on plugin reload).
- **Language control**: output language follows the draft by default; Chinese/English selectable in settings storage.
- **Reasoning-language guard (server)**: appends one system-level instruction to every agent-loop request — primary agents, subagents, and tool continuations — so runtime language directives are applied silently instead of being treated as a new task. Existing agent prompts are preserved; explicit first-turn language setup is not blocked; visible replies still follow the user's latest message unless explicitly overridden.
- **Error reporting**: on failure (API invalid / network error / malformed result, etc.) the toast shows the concrete reason (e.g. `UnexpectedStatus: 502`) instead of failing silently.
- Empty draft → a gentle guidance toast (not an error); no current model or empty result → toast, draft untouched. The command is disabled while generating.
- **Never auto-sends** — sending stays yours.

## Requirements

- OpenCode Desktop **2.2.6** (the desktop runtime provides `@opencode/plugin/gui`; types verified against 2.2.6).
- The server guard uses `@opencode/plugin` **2.3.0**; runtime loading of both `dist/server.js` and `dist/gui-experimental.cjs` was smoke-tested with Desktop CLI **2.4.3**.
- The GUI plugin channel is still marked **experimental** in the 2.2 series and may shift between minor versions; build/mount against your local version.

## Installation

### Option 1: install straight from GitHub (recommended, ships prebuilt bundle)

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

### Option 2: build from source

```sh
git clone https://github.com/leotse28/opencode-desktop-prompt-enhancer.git
cd opencode-desktop-prompt-enhancer
npm install       # install build dependencies
npm run typecheck # type check
npm run build     # produces dist/server.js and dist/gui-experimental.cjs
# after editing source: npm run dev (vite build --watch) — per the docs, the GUI reloads in every window on each rebuild
```

Then add the clone directory's **absolute path** to the `plugins` array in the global `~/.config/opencode/opencode.json`:

```jsonc
{ "plugins": ["C:/Users/BY/OpencodeProjects/opencode-desktop-prompt-enhancer"] }
```

Relative paths resolve against the config file's directory; absolute paths are used as-is. Changes should hot-reload per the docs; if the command doesn't appear, restart Desktop, or check load state/toggles/Reload under Settings > Extensions > Plugins.

## Behavior boundaries (design trade-offs)

- **Replaces the draft in place, never sends** — the decision stays with the user; since v0.3.1 replacement is fully automatic (no confirm dialog), undo is the safety net.
- Reads/writes only the composer of the **currently routed session**; Home / drafts page / subagent sessions have no composer — reported honestly, never guessed.
- **Cross-session delivery is in-memory**: switching away mid-enhancement parks the result in plugin memory, bound to the original session; switching back writes it automatically. Plugin reload / app restart clears the park (result lost then, same policy as the undo stack).
- Enhancement calls the desktop's built-in server stateless generation endpoint (`experimental.generate.text`, args `{prompt, model}`) with the model from `composer.model()`; this endpoint is **experimental** and billed to your configured model/quota — cost is on you.
- Draft and generated content live only in memory, never persisted; the only persisted setting is the language choice (the preview toggle was removed with fully automatic replacement).
- Not done: multi-step undo history (most recent only), a settings UI, auto-enhance on session-switch events (the host exposes no switch-event subscription; today it is "deliver the result across sessions", not "auto-trigger on switch").

## Version history

| Version | Highlights |
|---|---|
| v0.4.0 | **Server-side language guard**: `context` hook appends a system-level language-resolution instruction for primary agents, subagents, and tool continuations; GUI behavior unchanged |
| v0.3.1 | **Fully automatic replacement**: preview dialog removed, model result written straight into the composer; undo as the safety net |
| v0.3.0 | **Cross-session delivery**: switch away mid-enhancement, result is parked and bound to the session, written back automatically on return |
| v0.2.1 | Removed extra instructions; failure toast shows the concrete reason; session binding prevents mis-delivery; structured four-section output |
| v0.2.0 | Undo enhancement, extra instructions, language control, empty-draft guidance |
| v0.1.0 | First release: `/enhance` command + Enhance button, direct replacement |

## Design record (ADR-lite)

- Context/options: a server plugin exposing the enhancement endpoint over RPC, or the GUI calling the stateless generation endpoint directly; language-loop prevention could live only in prose instructions or in a runtime hook.
- Choice: GUI for prompt enhancement; a server `context` hook appends the language-resolution guard without replacing agent prompts.
- Consequences: the GUI still calls `experimental.generate.text` directly; the server hook preserves existing system parts and is idempotent; source edits require a rebuild; the GUI API is experimental and version-coupled.

## Uninstall

Remove this entry from the `plugins` array in `opencode.json`; delete the directory (keeping the source outside `.gitignore` is up to you).

## Status (honest mode)

- v0.4.0: type check, build, GUI tests (17 assertions), and server language-guard tests (7 assertions) pass. Desktop CLI 2.4.3 logs show both `dist/server.js` and `dist/gui-experimental.cjs` loading; a live request-level capture of the injected guard was not performed. Real Desktop rendering/toast/model calls/cross-session delivery are **not machine-tested** — no GUI automation available, needs manual acceptance.
- The guard is defensive: it does not modify the separate local `think-language-temperature` plugin that emits the runtime marker.
- Before loading a local plugin, please confirm your Desktop build does **not** reject third-party GUI plugins (check Extensions > Plugins status in settings).

---

## 简体中文

**简体中文** | [English](#opencode-desktop-prompt-enhancer)

OpenCode **Desktop** 的 GUI 插件（实验性通道）与服务端运行时守卫：在会话输入框里把随手写的草稿，用**当前模型**增强成更清晰、更可执行的提示词；同时避免 agent 反复重做推理语言选择。

## 用法（v0.4.0）

- **增强**：`/enhance` 命令或输入框上方「增强 / Enhance」按钮。
  - 读当前草稿（纯文本，提及按 `@text` 读、附件不读）→ 用当前模型生成增强结果；
  - **全自动替换**：模型返回后**直接写入输入框**，不再弹预览确认框；后悔可用 Toast 上的「撤销」按钮 / 「撤销」pill / `/enhance-undo` 一键恢复原文；
  - **结构化输出**：改写结果固定为四段结构——`## Goal`（目标）/ `## Context`（上下文）/ `## Constraints`（约束）/ `## Output Requirements`（输出要求），便于 AI 高效解析；
  - **会话绑定与送达**：增强全程绑定发起时的会话。若增强期间切走，结果**不会丢弃**，而是暂存绑定原会话；**切回原会话时自动写入输入框**并提示（带撤销按钮）；绝不写进别的对话框；撤销同样校验会话；
  - 替换成功后 Toast 带「撤销」按钮，或用 `/enhance-undo` 命令 / 输入框上方「撤销 / Undo」按钮恢复增强前的原文（仅最近一次，插件重载后清空）。
- **语言控制**：输出语言跟随草稿（默认）；设置存储里可选中文/英文。
- **推理语言守卫（服务端）**：向每次 agent loop 请求（主代理、子代理、工具续跑）追加一条 system 级指令，让运行时语言指令被直接静默执行，不再被当成新任务反复处理。保留现有 agent prompt；不阻止首次语言设置流程；可见回复仍默认跟随用户最新消息，除非用户明确指定。
- **错误提示**：增强失败（API 失效/网络错误/格式异常等）时，Toast 会展示具体失败原因（如 `UnexpectedStatus: 502`），不再静默。
- 空草稿 → 引导性提示（非报错）；取不到当前模型 / 结果为空 → Toast 提示，草稿原样不动。生成中命令禁用。
- **不自动发送**，发送仍由你。

## 要求

- OpenCode Desktop **2.2.6**（桌面端运行时提供 `@opencode/plugin/gui`，类型按 2.2.6 核验过）。
- 服务端守卫使用 `@opencode/plugin` **2.3.0**；已用 Desktop CLI **2.4.3** 冒烟验证 `dist/server.js` 与 `dist/gui-experimental.cjs` 均能加载。
- GUI 插件通道在 2.2 系列仍标为 **experimental**，个别版本间形态可能变；构建/挂载按本机版本。

## 安装

### 方式一：从 GitHub 直接安装（推荐，含预构建产物）

```sh
opencode plugin add github:leotse28/opencode-desktop-prompt-enhancer
```

或直接写进**全局** `~/.config/opencode/opencode.json`（Desktop 只读这个文件）：

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["github:leotse28/opencode-desktop-prompt-enhancer"]
}
```

> 部分旧版 OpenCode V2 对 `github:` 规格支持不稳定；若安装失败，用方式二。

### 方式二：从源码构建

```sh
git clone https://github.com/leotse28/opencode-desktop-prompt-enhancer.git
cd opencode-desktop-prompt-enhancer
npm install       # 装构建依赖
npm run typecheck # 类型核查
npm run build     # 产出 dist/server.js 与 dist/gui-experimental.cjs
# 改源码后：npm run dev (vite build --watch) —— 按文档，每次重建时 GUI 在各窗口重载
```

然后把克隆目录的**绝对路径**加进全局 `~/.config/opencode/opencode.json` 的 `plugins` 数组：

```jsonc
{ "plugins": ["C:/Users/BY/OpencodeProjects/opencode-desktop-prompt-enhancer"] }
```

相对路径按 config 文件所在目录解析，绝对路径直接可用。改动后按文档应自动重载；若命令没出现，重启 Desktop，或 Settings > Extensions > Plugins 里看加载状态/开关/Reload。

## 行为边界（设计取舍）

- **草稿等位替换，但不发送** —— 决定权在用户；v0.3.1 起替换全自动（无确认框），撤销是后悔药。
- 只读写**当前路由会话**的 composer；Home / 草稿页 / 子代理会话等无 composer 的情形读不到，如实报错不猜。
- **跨会话送达是内存级**：增强期间切走时结果暂存在插件内存并绑定原会话，切回时自动写入；插件重载/应用重启后暂存清空（此时结果丢失，与撤销栈同策略）。
- 增强走桌面自带 server 的无状态生成端（`experimental.generate.text`，入参 `{prompt, model}`），模型取 `composer.model()`；这条是 **experimental**，且用的是你配置的模型/额度——成本归属请自觉。
- 草稿与生成内容只在内存中使用，不持久化；持久化的只有一项设置（语言选择；预览开关已随全自动替换移除）。
- 未做：多次历史撤销（仅最近一次）、设置界面、切换会话事件的自动增强（宿主无切换事件订阅；当前是"增强结果跨会话送达"，不是"切换时自动触发增强"）。

## 版本历史

| 版本 | 要点 |
|---|---|
| v0.4.0 | **服务端语言守卫**：`context` hook 为主代理、子代理和工具续跑追加 system 级语言决议指令；GUI 行为不变 |
| v0.3.1 | **替换全自动**：移除预览确认框，模型返回直接写入输入框；撤销为后悔药 |
| v0.3.0 | **跨会话送达**：增强期间切走，结果暂存绑定原会话，切回自动写入并提示 |
| v0.2.1 | 移除附加指示；失败 toast 显示具体原因；会话绑定防错误投放；结构化四段输出 |
| v0.2.0 | 撤销增强、附加指示、语言控制、空草稿引导 |
| v0.1.0 | 首版：/enhance 命令 + Enhance 按钮，直替换 |

## 设计记录（ADR-lite）

- 上下文/选项：server 插件 + RPC 暴露增强端点，或者 GUI 直接调无状态生成；语言循环防护可以只写在说明文字里，也可以放进运行时 hook。
- 选择：GUI 负责提示词增强；服务端 `context` hook 追加语言决议守卫，不替换 agent prompt。
- 后果：GUI 仍直接调用 `experimental.generate.text`；服务端 hook 保留现有 system parts 且幂等；改源码要重建；GUI API experimental、版本耦定。

## 卸载

`opencode.json` 的 `plugins` 数组删掉本项；删除目录即可（该目录在 `.gitignore` 之外由你决定是否留源码）。

## 状态（诚实模式）

- v0.4.0：类型检查、构建、GUI 测试（17 项断言）、服务端语言守卫测试（7 项断言）均通过。Desktop CLI 2.4.3 日志确认 `dist/server.js` 与 `dist/gui-experimental.cjs` 均加载；未单独抓包验证真实请求中的守卫注入。Desktop 内真实渲染/Toast/模型调用/跨会话送达**未实测**——无 GUI 自动化手段，需人工验收。
- 守卫是防御性措施：不修改独立本地插件 `think-language-temperature`，运行时标记由该插件发出。
- 请确认你的 Desktop 构建在加载本地插件前**没有拒绝第三方 GUI 插件**（设置里看 Extensions > Plugins 状态）。
