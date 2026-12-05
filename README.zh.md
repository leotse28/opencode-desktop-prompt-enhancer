# opencode-desktop-prompt-enhancer

[English](README.md) | [简体中文](README.zh.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md)

OpenCode **Desktop** 的 GUI 插件（实验性通道），外加一个服务端运行时守卫。它用**当前模型**把会话输入框里的草稿改写成更清晰、更可执行的提示词——支持两种风格：四段式指令与引导式五段指令——并避免 agent 反复重做推理语言选择。

## 功能

- **增强** —— `/enhance` 命令或输入框上方的 **Enhance** 按钮。按纯文本读取当前草稿（`@text` 提及会读取，附件不读），用输入框当前模型改写，结果**直接写回输入框**，不弹预览或确认框。
- **增强 2（引导式）** —— `/enhance2` 命令或 **Enhance 2** 按钮。改写结果使用五段结构——`## Goal`、`## Context`、`## Done Looks Like`、`## Avoid`、`## Check Your Work`——并在末尾要求目标 agent 开工前提出最多 5 个澄清问题。
- **固定分段输出** —— 经典风格始终按 `## Goal`、`## Context`、`## Constraints`、`## Output Requirements` 的顺序输出，便于下游 agent 解析。
- **撤销** —— Toast 上的撤销按钮、**Undo** 按钮或 `/enhance-undo` 命令可恢复增强前的草稿。每个会话保留最近一次，插件重载后清空。
- **会话绑定与跨会话送达** —— 一次增强属于发起它的会话。模型运行期间切走，结果会暂存在内存中并绑定原会话，切回时自动写入输入框。它不会写进别的会话的草稿；撤销状态也按会话保存。
- **按会话隔离运行状态** —— 只有正在增强的那个会话会禁用命令和按钮，其他会话照常可用。
- **语言控制** —— 输出语言默认跟随草稿；`/enhance-lang auto|zh|en` 选择语言，选择会被记住。
- **模型就绪处理** —— 首次使用时短暂等待输入框的模型目录加载；遇到「Model not found」会在服务器目录稳定前重试几次。
- **服务端推理语言守卫** —— 为每次 agent loop 请求（主代理、子代理、工具续跑）追加一条 system 级指令。保留现有 system 内容，重复追加不会产生重复项。
- **具体失败原因** —— 增强失败时，Toast 显示底层原因（例如 `UnexpectedStatus: 502`）；连接层与网关故障用通俗语言说明，原始错误保留在详情里。
- **不自动发送** —— 提示词留在输入框里，由你检查并发送。

## 环境要求

- OpenCode Desktop **2.2.6** —— 桌面运行时提供 `@opencode/plugin/gui`；类型按 2.2.6 核验。
- 服务端守卫使用 `@opencode/plugin` **2.3.0**。
- `dist/server.js` 与 `dist/gui-experimental.cjs` 均已用 Desktop CLI **2.4.3** 冒烟验证可加载。
- GUI 插件通道在 2.2 系列仍标为 **experimental**，小版本之间形态可能变化；请按本机版本构建与挂载。

## 安装

### 方式一 —— 从 GitHub 安装（推荐，含预构建产物）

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

> 部分旧版 OpenCode V2 对 `github:` 规格支持不稳定；若安装失败，请用方式二。

### 方式二 —— 从源码构建

```sh
git clone https://github.com/leotse28/opencode-desktop-prompt-enhancer.git
cd opencode-desktop-prompt-enhancer
npm install       # 安装构建依赖
npm run typecheck # 类型检查
npm run build     # 产出 dist/server.js 与 dist/gui-experimental.cjs
# 修改源码后：npm run dev（vite build --watch）
```

然后把克隆目录的**绝对路径**加进全局 `~/.config/opencode/opencode.json` 的 `plugins` 数组：

```jsonc
{ "plugins": ["C:/Users/BY/OpencodeProjects/opencode-desktop-prompt-enhancer"] }
```

相对路径按配置文件所在目录解析，绝对路径直接使用。若命令没有出现，重启 Desktop，或在 Settings > Extensions > Plugins 中查看加载状态、开关与 Reload。

## 使用

| 触发方式 | 作用 |
|---|---|
| `/enhance` | 改写当前草稿（四段式） |
| **Enhance** 按钮 | 与 `/enhance` 相同；运行期间标签变为「Enhancing…」 |
| `/enhance2` | 以引导式五段结构改写当前草稿 |
| **Enhance 2** 按钮 | 与 `/enhance2` 相同；运行期间标签变为「Enhancing…」 |
| `/enhance-undo` | 恢复最近一次增强前的草稿 |
| **Undo** 按钮 | 与 `/enhance-undo` 相同 |
| `/enhance-lang auto\|zh\|en` | 选择改写结果的语言并记住 |
| Toast 上的「Undo」动作 | 替换成功后恢复原文 |

草稿为空时给出引导提示而非报错。取不到模型，或模型没有返回可用文本时，草稿保持原样，并由 Toast 说明原因。

## 行为边界（设计取舍）

- **原位替换草稿，不发送。** 决定权在你；自 v0.3.1 起替换全自动，撤销是后悔药。
- 只读写**当前路由会话**的输入框。Home、草稿页与子代理会话没有输入框；这种情况如实报告，不做猜测。
- **跨会话送达是内存级的。** 暂存的结果能跨会话切换，但插件重载或应用重启后丢失。
- 增强调用桌面自带的无状态生成端点（`experimental.generate.text`，入参 `{prompt, model}`），模型取自 `composer.model()`。该端点为 **experimental**，费用计入你配置的模型与额度。
- 草稿与生成文本只在内存中使用，不持久化。唯一持久化的设置是语言选择。
- 未实现：多步撤销历史（仅最近一次）、设置界面、切换会话时自动增强（宿主未提供切换事件订阅；当前是「跨会话送达」，不是「切换时触发」）。

## 版本历史

| 版本 | 要点 |
|---|---|
| v0.5.0 | 增强 2 引导式风格；`/enhance-lang`；等待模型目录并重试「Model not found」；撤销按会话保存；连接与网关故障用通俗语言说明；写入确认 |
| v0.4.0 | 服务端语言守卫：`context` hook 为主代理、子代理与工具续跑追加 system 级语言决议指令 |
| v0.3.1 | 全自动替换：移除预览确认框，结果直接写入输入框 |
| v0.3.0 | 跨会话送达：增强期间切走，结果暂存并在切回时写回 |
| v0.2.1 | 移除附加指示；失败 Toast 显示具体原因；会话绑定防止错误投放；结构化四段输出 |
| v0.2.0 | 撤销、附加指示、语言控制、空草稿引导 |
| v0.1.0 | 首版：`/enhance` 命令与 Enhance 按钮，直接替换 |

## 设计记录（ADR-lite）

- 上下文与选项：由 server 插件通过 RPC 暴露增强端点，或由 GUI 直接调用无状态生成端点；语言循环防护可以只写在说明文字里，也可以放进运行时 hook。
- 选择：GUI 负责提示词增强；服务端 `context` hook 追加语言决议守卫，不替换 agent prompt。
- 后果：GUI 仍直接调用 `experimental.generate.text`；服务端 hook 保留现有 system 内容且幂等；改源码需要重新构建；GUI API 为 experimental，与版本耦合。

## 卸载

从 `opencode.json` 的 `plugins` 数组中删除本项，并删除插件目录。

## 状态（如实说明）

- 2026-12-05，三个核心测试脚本针对构建产物 `dist/` 全部通过：`test-build-prompt.cjs`（32 项断言）、`test-language-guard.cjs`（7 项断言）、`test-undo-action.cjs`（4 项断言），共 43 项断言，0 失败。
- 当前代码按会话隔离运行状态、按会话保存撤销，并把纯决策抽成 `undoAction`、`networkCause`、`statusOf`、`gatewayCause`、`responseText`；均由上述断言覆盖。
- Desktop CLI 2.4.3 日志显示 `dist/server.js` 与 `dist/gui-experimental.cjs` 均能加载；未对注入的守卫做真实请求级抓包。
- Desktop 内真实渲染、Toast、模型调用与跨会话送达**未做机器测试** —— 没有 GUI 自动化手段，需要人工验收。
- 测试工作区 `PromptEnhacerProject/` 已列入 `.gitignore`，因此全新克隆不含这些脚本，`npm test` 在补齐前无法运行。
- 守卫是防御性措施：不修改发出运行时标记的独立本地插件 `think-language-temperature`。
- 加载本地插件前，请确认你的 Desktop 构建不拒绝第三方 GUI 插件（Settings > Extensions > Plugins）。