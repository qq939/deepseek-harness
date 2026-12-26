# DSH fork: built-in KVM Live, per-Session KVM mini window

This is a source fork of DeepSeek Harness `v0.3.0-rc.5` (tag `dsh-v0.3.0-rc.5`, commit
`42235f12`), adding a KVM Live built-in to the stock web app.

## What changed

| Area | Change |
|---|---|
| `packages/experimental/kvm-live/` | The KVM Live host + client plugin, now `@deepseek-ai/dsh-kvm-live`. Copied from the external `dsh-freefall` bundle and extended. |
| `packages/bundle/web-app/cordis.patch.yml` + `package.json` | Mounts the KVM Live built-in for every web/desktop profile (no install step). |
| `packages/client/ui-conversation/.../contract/slots.ts` | New session-scoped `conversation.kvmLive` slot. |
| `packages/client/ui-conversation/.../apply.ts` | Declares that slot as a child of `main.conversation` (session scope). |
| `packages/client/ui-conversation/.../ConversationMainPanel.tsx` | Wraps the Conversation in a flex split: transcript/composer on the left, `<aside data-kvm-live-aside>` on the right for every Session (also IM/QQ sessions). |
| `ConversationRoot.module.css` | `.kvmSplit` / `.kvmSplitMain` / `.kvmAside` (340px right column; 300px under 1200px). |
| `tsdown.config.ts` | Excludes the plain-JS kvm-live package from the TypeScript entry enumeration. |

## KVM Live in the fork

- **Every Session has the KVM Live mini window**: it is the `conversation.kvmLive` slot rendered next to the transcript. The window has the same controls (开始/接管/设置/全屏).
- **Session context**: the client sends `?session=<sessionId>` with the state poll and commands. The host stores it as the active conversation and `callModel()` includes the last 8 user/assistant text messages of that Session's event log in the planner prompt. A header badge `已带会话上下文` appears when the current window is attached to that context. The standalone KVM Live panel (no Session) clears the context.
- **What the model did**: every planner step is kept in `S.steps` with parsed commands, the raw reply, and the screenshot it looked at. `state.steps` drives a **模型做了什么** strip in the mini window (screenshot thumbnail + command list). Screenshots are served from memory at `/api/kvm-live/shot/<id>` (last 24). Steps reset per goal.
- `speechToText` is now looked up optionally (`ctx.get('speechToText')`), so the plugin also loads in the stock web profile (which does not mount the voice-input bundle). Voice input works where that service is available.

## Build & run

```sh
cd dsh-fork
pnpm install
pnpm run build
node --import tsx/esm apps/cli/src/bin.ts web --no-open --port 63100
```

Use a separate `DSH_HOME` for a test profile if you do not want to touch the desktop app profile:

```sh
DSH_HOME=~/Documents/deepseek-harness/dsh-fork-home \
  node --import tsx/esm apps/cli/src/bin.ts web --no-open --port 63100
```

On first start the web host prints a `dsh web: http://127.0.0.1:63100/?token=...` link
(or a plugin can read the `webserver/entry-url` entry). Open it once so the browser has
the login cookie.

The plugin also writes the authenticated URL to `$DSH_HOME/kvm-live.login-url`
(chmod 600) on startup, so a restart stays easy to open: `open "$(cat ~/.dsh/kvm-live.login-url)"`.

## Verification notes (2026-12-26)

- `pnpm run build` completed: 11 gates passed (host/client compiler, bundles, Web build).
- Ran the built web app against a copy of the desktop DSH home (sessions copied) and
  opened it in headless Chrome via CDP.
- Sidebar showed `未分组 → 配置 dsh 会话接口与 baseurl` (an `im-e064…` / QQ session) with
  the KVM Live mini window in a 340px right column; `contextSessionId` became that IM
  session id and the badge `已带会话上下文` was visible.
- Sent a read-only goal ("仅根据当前会话上下文…回复上一轮让删除的程序名") from the IM
  session. The host logged `已读取当前会话上下文（5305 字）`, the planner answered
  `macbuddylive`, and the `模型做了什么` strip showed the step screenshot + `say "…"` command.
- `/api/kvm-live/shot/1` returned 200 image/jpeg.
- Note: on this machine Node's built-in CA failed against the local TLS interception chain
  (`self-signed certificate in certificate chain`); the test server was started with
  `NODE_TLS_REJECT_UNAUTHORIZED=0`. This is an environment certificate issue, not code.


## Global prompt + kvm_live agent tool (2026-12-26)

- All Sessions receive the KVM Live guidance from the kvm-live plugin's global
  `ctx.systemPrompt.section({ name: 'kvm-live:guidance' })` registration (a
  `personaSuffix` is overridden by agent presets and did not apply). It says the
  GLKVM is physically wired to the computer the user calls "GPU", that the
  wiring target can change (trust the screen, not the name), and to call the
  `kvm_live` tool first for any task about that computer / KVM Live.
- The kvm-live host plugin registers an agent-facing `kvm_live` tool:
  - `action: "status"` — connection/frame/busy state + recent KVM Live log.
  - `action: "look"` — fresh screenshot written to
    `<workspace>/kvm-live-sessions/shots/kvm-live-<ts>.jpg`; the returned path
    is meant for `read_image`.
  - `action: "goal"` + `goal: "..."` — delegates to the KVM Live planner
    (runGoal), waits for it, and returns the per-step log.
- `packages/experimental/kvm-live/package.json` depends on
  `@deepseek-ai/dsh-tools` for `defineTool`.

## 2026-12-26 11:15 — 公共提示词改为可编辑的 PERSONA.md

- The former `kvm-live:guidance` section was replaced by a new shared plugin
  `@deepseek-ai/dsh-public-prompt` mounted in the web-app bundle.
- Source of truth: `$DSH_HOME/PERSONA.md` (chmod 600), seeded with that KVM Live
  guidance text. The plugin reads it on each prompt assembly and registers the
  global `public-prompt` systemPrompt section (order 9000, `interpolate:false`).
- Edit it in DSH: **设置 → 公共提示词** — a textarea with 保存 / 重新加载 /
  恢复默认内容. Next turn sees the change.
- Every Session (Standard/Creator, QQ/IM, KVM Live) shares the same section.
