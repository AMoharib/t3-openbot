# T3 OpenBot — Detailed Implementation Plan

> **Designed for execution by a fast/cheaper AI model.**
> Read [ARCHITECTURE.md](./ARCHITECTURE.md) once before starting. Execute **one phase at a time** in order. Run every verification gate and check off items as you complete them. Do not invent parallel architectures or refactor unrelated T3 Code code.

---

## Progress Tracker

- [x] **Phase 0:** Local toolchain (`vp`), baseline T3 Code custom frontend verified in Desktop
- [x] **Phase 1:** Local OpenBot API CORS proxy (`scripts/openbot-proxy.mjs`)
- [x] **Phase 2:** OpenBot browser-extension embed bundle (`openbot-embed/` + `scripts/build-openbot-embed.mjs`)
- [x] **Phase 3:** Persistent `OpenBotProvider` + native `OpenBotSidebarSection` above the thread list
- [x] **Phase 4:** Main-pane `/_chat/openbot` route hosting Shadow DOM OpenBot chat, sign-in, channels & settings
- [x] **Phase 5:** UX polish, theme sync, auto-start proxy helper, checks & end-to-end verification

---

## Phase 0 — Toolchain & Custom Frontend Baseline

**Goal:** Install Vite+ (`vp`), install T3 Code workspace dependencies, and prove the unmodified custom frontend loads cleanly in T3 Code Desktop before making any OpenBot changes.

### Tasks

1. Check if `vp` is on `PATH` (`command -v vp`). If missing, install it per [docs/operations/00_development.md](../operations/00_development.md):
   ```sh
   curl -fsSL https://vite.plus | bash
   ```
   Ensure `~/.vite-plus/bin` (or whichever path installer prints) is on `PATH` for subsequent commands.
2. From the repo root (`~/Projects/t3-openbot`), install dependencies:
   ```sh
   vp i
   ```
   > **Warning:** Never start `vp run dev` (which starts a backend server) against `~/.t3/userdata`. We only ever run `vp run dev:web` or `cd apps/web && vp build`.
3. Run a test production build of `apps/web`:
   ```sh
   cd apps/web && vp build
   ```
4. Verify live Vite dev server starts and prints a Local URL + fingerprint:
   ```sh
   vp run dev:web
   ```
   Confirm it starts cleanly on `http://127.0.0.1:5733` (or next available port) without errors, then stop it when verified (or keep running if the user wants to test **View -> Use Custom Frontend...** immediately).

### Verification Gate (Phase 0)

- `vp --version` succeeds.
- `apps/web/dist/index.html` is produced by `vp build` with exit code 0.
- `vp run dev:web` prints a local URL without build errors.

---

## Phase 1 — Local OpenBot API CORS Proxy

**Goal:** Enable `t3code://app` (and Vite dev server) to call `https://api.openbot.run` without Chromium CORS rejection, while keeping zero third-party dependencies and binding strictly to `127.0.0.1`.

### Files to create

- `scripts/openbot-proxy.mjs`

### Exact specification

1. Pure Node ESM (`node:http`, built-in `fetch`, `node:url`), zero npm dependencies.
2. Config via env vars with safe defaults:
   - `OPENBOT_PROXY_HOST` = `"127.0.0.1"` (refuse non-loopback unless explicitly overridden)
   - `OPENBOT_PROXY_PORT` = `28425`
   - `OPENBOT_UPSTREAM_ORIGIN` = `"https://api.openbot.run"`
3. **Health endpoint:** `GET /healthz` -> `200 { "ok": true, "upstream": "https://api.openbot.run" }` with CORS headers.
4. **Strict route allowlist** (return `404` for everything else):
   - `/v1/auth/`
   - `/v1/mobile-auth/`
   - `/v1/remote/`
   - `/v1/me/`
5. **Allowed origins check** (when `Origin` header is present):
   - Allow `t3code://app`, `t3code-dev://app`, `http://127.0.0.1:*`, `http://localhost:*`.
   - Echo the allowed `Origin` in `Access-Control-Allow-Origin` (or `*` when no `Origin` header was sent).
   - Set:
     - `Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS`
     - `Access-Control-Allow-Headers: Content-Type, Authorization, Idempotency-Key, X-OpenBot-Bookmark`
     - `Access-Control-Expose-Headers: Retry-After, X-OpenBot-Bookmark`
     - `Access-Control-Max-Age: 600`
   - Answer `OPTIONS` preflights directly with `204`.
6. **Request forwarding:**
   - Forward method, path + query string, request body (cap at 1 MiB), and safe headers (`content-type`, `authorization`, `idempotency-key`, `accept`, `x-openbot-bookmark`).
   - Do **not** forward browser `origin`, `host`, `referer`, or `sec-fetch-*` headers to upstream.
   - Stream/return upstream status, `content-type`, `retry-after`, `cache-control`, `x-openbot-bookmark`, and response body + CORS headers.
   - Catch upstream network errors and return `502 { "error": { "code": "proxy_upstream_error", "message": "..." } }` with CORS headers.

### Verification Gate (Phase 1)

Start `node scripts/openbot-proxy.mjs` briefly and verify:

1. `curl -sS http://127.0.0.1:28425/healthz` returns `{"ok":true,...}`.
2. `curl -si -X OPTIONS http://127.0.0.1:28425/v1/auth/email/start -H "Origin: t3code://app" -H "Access-Control-Request-Method: POST"` returns `204` with `Access-Control-Allow-Origin: t3code://app`.
3. `curl -si -X POST http://127.0.0.1:28425/v1/auth/email/start -H "Origin: t3code://app" -H "Content-Type: application/json" -d '{}'` returns `400` JSON `invalid_email` **with** `Access-Control-Allow-Origin: t3code://app`.
4. `curl -si http://127.0.0.1:28425/not-allowed` returns `404`.
   Stop the test process cleanly afterward.

---

## Phase 2 — OpenBot Browser-Extension Embed Bundle

**Goal:** Build a self-contained ES module + Shadow-DOM-ready CSS bundle from `openbot-hub/openbot`'s `apps/browser-extension` using Bun + Vite, without touching any React code yet.

### Files to create

- `scripts/build-openbot-embed.mjs` — automates cloning/updating `.openbot-src/` at pinned tag `v0.91.1`, running `bun install --frozen-lockfile` when needed, building via `openbot-embed/vite.embed.config.ts`, post-processing Shadow DOM CSS (`:root` -> `:host`, hoisting `@font-face` / `@property`), and copying output into `apps/web/src/openbot/vendor/`.
- `openbot-embed/src/chrome-shim.ts` — installs minimal `globalThis.chrome` fallback (`permissions.contains/request` -> `true`, `runtime.getManifest` -> `{ version: "0.91.1" }`) and exports `createLocalStorageArea(prefix = "t3-openbot:")` implementing `chrome.storage.StorageArea` (`get`, `set`, `remove`, `clear`) over `window.localStorage` (with JSON serialization & quota error handling).
- `openbot-embed/src/EmbedSignInScreen.tsx` — clean SolidJS sign-in view reusing OpenBot's `@openbot/brand` (`AppLogo`) and `@openbot/ui` (`AccountLogin` / `Button` / `Input`) wired to `startEmailSignIn` + `verifyEmailCode` from `.openbot-src/apps/browser-extension/src/account.ts`. Shows helpful inline notice if the local proxy (`http://127.0.0.1:28425`) is unreachable (e.g. "Start OpenBot API proxy: `node scripts/openbot-proxy.mjs`").
- `openbot-embed/src/entry.tsx` — main exported embed module.
- `openbot-embed/vite.embed.config.ts` — Vite library build config (SolidJS + Tailwind v4 + `@openbot/i18n` `lazyLanguageCatalogs()`, `format: "es"`, single entry `entry.tsx`, `define` setting `VITE_OPENBOT_API_URL` to dynamic proxy getter or default `http://127.0.0.1:28425`, `VITE_OPENBOT_ANALYTICS_URL: ""`).
- `apps/web/src/openbot/vendor/openbot-embed.d.ts` — committed TypeScript declarations for the bridge API so T3 Code's `vp run check` always typechecks cleanly.

### Exact public API of `openbot-embed` (`openbot-embed.d.ts`)

```ts
export type OpenBotConnectionStatus =
  | "loading"
  | "signed_out"
  | "proxy_offline"
  | "listing"
  | "connecting"
  | "ready"
  | "empty"
  | "failed";

export interface OpenBotHostSummary {
  readonly hostId: string;
  readonly name: string;
  readonly hosted?: boolean;
  readonly role: "owner" | "admin" | "member";
}

export interface OpenBotAgentSummary {
  readonly id: string;
  readonly name: string;
  readonly title?: string | null;
  readonly status: string; // e.g. "idle" | "working" | "waiting" | ...
  readonly preview: string;
  readonly updatedAt: string | null;
  readonly unreadCount: number;
  readonly pinned: boolean;
  readonly folderId: string | null;
  readonly avatarUrl: string | null;
  readonly color: string | null;
  readonly pendingPromptCount: number;
}

export interface OpenBotChannelSummary {
  readonly id: string;
  readonly name: string;
  readonly preview: string;
  readonly unreadCount: number;
  readonly activeTasks: number;
  readonly pinned: boolean;
  readonly folderId: string | null;
}

export interface OpenBotSnapshot {
  readonly status: OpenBotConnectionStatus;
  readonly error: string | null;
  readonly offline: boolean;
  readonly userEmail: string | null;
  readonly hosts: readonly OpenBotHostSummary[];
  readonly activeHostId: string | null;
  readonly activeHostName: string | null;
  readonly agents: readonly OpenBotAgentSummary[];
  readonly channels: readonly OpenBotChannelSummary[];
  readonly totalUnread: number;
  readonly activeView:
    | { readonly kind: "sign-in" }
    | { readonly kind: "connecting" }
    | { readonly kind: "agent"; readonly agentId: string; readonly taskId: string | null }
    | { readonly kind: "channel"; readonly channelId: string }
    | { readonly kind: "agent-settings"; readonly agentId: string }
    | { readonly kind: "new-agent" }
    | { readonly kind: "new-channel" }
    | { readonly kind: "settings" };
}

export interface OpenBotBridge {
  getSnapshot(): OpenBotSnapshot;
  subscribe(listener: () => void): () => void;
  start(): Promise<void>;
  retry(): Promise<void>;
  selectHost(hostId: string): Promise<void>;
  openAgent(agentId: string, taskId?: string | null): void;
  openChannel(channelId: string): void;
  openAgentSettings(agentId: string): void;
  openNewAgent(): void;
  openSettings(): void;
  openSignIn(): void;
  signOut(): Promise<void>;
  dispose(): void;
}

export interface OpenBotMountOptions {
  readonly bridge: OpenBotBridge;
  readonly colorScheme: "light" | "dark";
  readonly onOpenExternal?: (url: string) => void;
  readonly onClose?: () => void;
}

export interface OpenBotMountedView {
  setColorScheme(scheme: "light" | "dark"): void;
  dispose(): void;
}

export function createOpenBotBridge(options?: { readonly apiBaseUrl?: string }): OpenBotBridge;

export function mountOpenBotView(
  shadowRoot: ShadowRoot,
  options: OpenBotMountOptions,
): OpenBotMountedView;
```

### Implementation details & gotchas for Phase 2

1. **Runtime-configurable `apiBaseUrl`:** In `.openbot-src/apps/browser-extension/src/account.ts`, `ACCOUNT_API_URL` reads `import.meta.env.VITE_OPENBOT_API_URL` at module load. In `vite.embed.config.ts`, set `define["import.meta.env.VITE_OPENBOT_API_URL"]` to `JSON.stringify("http://127.0.0.1:28425")` (or read `globalThis.__T3_OPENBOT_API_URL__ ?? "http://127.0.0.1:28425"`).
2. **Initialize shims BEFORE importing OpenBot modules:** Call `installChromeShim()` and `useStorageArea(createLocalStorageArea())` before `readSession()` / `createHostConnection()`.
3. **Reuse OpenBot's real screens directly from `.openbot-src/apps/browser-extension/src/`:**
   - `ChatScreen` (for `activeView.kind === "agent"`)
   - `ChannelScreen` (for `activeView.kind === "channel"`)
   - `AgentSettingsScreen` (for `activeView.kind === "agent-settings"`)
   - `NewAgentScreen` (for `activeView.kind === "new-agent"`)
   - `ConnectingScreen` & `NoServersScreen`
   - `createHostConnection`, `createWorkspace`, `createReconnectLoop`
4. **Shadow DOM CSS build step (`scripts/build-openbot-embed.mjs`):**
   - After Vite builds `openbot-embed.css`, parse/transform it:
     - Extract all `@font-face { ... }` and `@property ... { ... }` blocks into `openbot-embed-host.css` (imported in T3 Code's `apps/web/src/openbot/OpenBotHostView.tsx` so document-level fonts & CSS typed properties work).
     - In `openbot-embed.css`, rewrite `:root[data-openbot-color-scheme="light"]` -> `:host([data-openbot-color-scheme="light"])` and remaining `:root` -> `:host`, and `html,\nbody,\n#root` -> `:host, .openbot-shadow-root`.
   - Export `openbot-embed.css` as raw string (`?raw`) so `mountOpenBotView` attaches a `<style>` element (or `adoptedStyleSheets`) directly into `shadowRoot`.
5. **Avatar URLs for Sidebar:** Expose resolved avatar URLs (`pictures[agent.id]?.url ?? null`) in `OpenBotAgentSummary` so T3 Code's native React sidebar can render each agent's real avatar (or colored monogram fallback when missing).
6. **Clean up `openbot-embed` bundle size / assets:** Inline small assets or emit into `apps/web/src/openbot/vendor/assets` with relative URLs (`base: "./"`). Check that `apps/web` Vite build bundles them cleanly into `apps/web/dist/assets/`.
7. **Pin `.openbot-src/` gitignore:** Confirm `.openbot-src/` is ignored and NEVER committed; `apps/web/src/openbot/vendor/` generated build outputs can be either gitignored + built via `bun scripts/build-openbot-embed.mjs` or committed locally (prefer gitignored + clear build error if missing, OR commit locally only if small `< 1.5 MB` — check actual bundle size first!).

### Verification Gate (Phase 2)

1. `bun scripts/build-openbot-embed.mjs` exits `0` and produces `apps/web/src/openbot/vendor/openbot-embed.mjs`, `openbot-embed.css`, `openbot-embed-host.css`.
2. Smoke-test in Node/Vitest or a tiny HTML harness that importing `openbot-embed.mjs` does NOT throw `ReferenceError: chrome is not defined` and `createOpenBotBridge().getSnapshot()` returns `{ status: "loading" | "signed_out", ... }`.
3. `cd apps/web && vp build` still succeeds with zero Vite/Rolldown errors.

---

## Phase 3 — Persistent OpenBot Provider & Native Sidebar Section Above Thread List

**Goal:** Show your OpenBot agents natively in T3 Code's left sidebar, directly **above** the T3 Code thread list, with live connection state, server badge, agent status indicators, unread badges, and collapse toggle.

### Files to create

- `apps/web/src/openbot/OpenBotProvider.tsx`
  - React Context + `useOpenBot()` and `useOpenBotSnapshot()` (using `useSyncExternalStore` over `bridge.subscribe` / `bridge.getSnapshot`).
  - Instantiates the singleton `OpenBotBridge` via lazy `import("./vendor/openbot-embed.mjs")` (so T3 Code's initial paint is never blocked and if the vendor bundle is missing, the UI degrades gracefully to a clear setup notice instead of crashing T3 Code!).
  - Starts connection automatically on mount; disposes on unmount.
- `apps/web/src/openbot/OpenBotSidebarSection.tsx`
  - Placed right above the T3 Code thread list inside `<SidebarContent>`.
  - Visual & UX spec (must match T3 Code's native sidebar aesthetic and compact theme):
    - **Collapsible header row:** `"OpenBot"` label + active server pill (clickable to switch hosts when `hosts.length > 1`) + subtle connection status dot (green = ready, amber pulse = connecting, red = proxy offline/error) + compact action icons (`+` new agent when ready, chevron collapse toggle).
    - **Persist collapsed state** in `localStorage` (`t3-openbot:sidebar-collapsed`).
    - **When `signed_out`:** Compact single-row CTA button (`Connect OpenBot`) that navigates to `/openbot?view=sign-in`.
    - **When `proxy_offline`:** Compact amber banner (`OpenBot proxy offline` + `Retry` button + tooltip with `node scripts/openbot-proxy.mjs`).
    - **When `ready`:**
      - Pinned agents first, then remaining agents sorted by recent activity (capped with a `"Show N more"` expander if > 6 agents so the T3 Code thread list always remains visible without scrolling miles!).
      - Optional compact toggle or sub-group for OpenBot **Channels** if `channels.length > 0`.
      - Each agent row shows:
        - 20px–22px circular avatar (agent picture or tinted initial using `agent.color`)
        - Agent name (truncated cleanly) + subtle status dot when `working` or `pendingPromptCount > 0` (amber attention indicator!)
        - Active highlight (`isActive`) when current route is `/openbot` with matching `kind=agent&id=<agent.id>`
        - Unread pill badge when `agent.unreadCount > 0`
      - Clicking a row calls `bridge.openAgent(agent.id)` and `navigate({ to: "/openbot", search: { kind: "agent", id: agent.id } })`.
      - Subtle bottom divider separating the OpenBot section cleanly from T3 Code's Pinned / Active thread list below.
    - **Hide during active T3 Code thread search** (`showRecentSearches` or `isSearchingThreads`) — or optionally filter OpenBot agents alongside search! (Start by collapsing/hiding when `showRecentSearches` is open so thread search keyboard navigation is never disrupted.)

### Minimal edits to existing T3 Code files

1. `apps/web/src/AppRoot.tsx`:
   - Wrap `<RouterProvider router={router} />` with `<OpenBotProvider>`.
2. `apps/web/src/components/Sidebar.tsx` (around line 3809):
   - Render `<OpenBotSidebarSection hidden={showRecentSearches} />` right before `<SidebarGroup className="flex-1" role="presentation">`.

### Pitfalls to avoid (T3 Code repo rules)

- Follow `oxlint-plugin-t3code` rules:
  - Any `useEffect` syncing with the external bridge must have a 1-line comment `// oxlint-disable-next-line t3code/no-unreasoned-state-sync -- <reason>` if lint flags it.
  - Do not use `any`.
  - Do not modify `apps/web/src/components/ui/*` primitives (`shadcn/no-restyle`).
  - Keep user-facing strings clean (plain strings or `gt` where T3 Code requires; verify `vp run check` passes).
  - Do not break T3 Code's drag-and-drop (`DndContext` / `SortableContext`) — `<OpenBotSidebarSection />` MUST sit **outside** `<DndContext>` (which is inside `<SidebarGroup className="flex-1">`).

### Verification Gate (Phase 3)

1. `vp run check apps/web/src/openbot apps/web/src/AppRoot.tsx apps/web/src/components/Sidebar.tsx` passes with 0 errors.
2. `cd apps/web && vp build` succeeds.
3. Load the custom frontend in T3 Code Desktop (**View -> Use Custom Frontend...** -> Vite URL or `apps/web/dist`):
   - Confirm the `"OpenBot"` section renders cleanly **above** the T3 Code thread list.
   - Confirm T3 Code threads still drag, pin, search, snooze, and open normally.

---

## Phase 4 — Main-Pane `/_chat/openbot` Route & Shadow DOM Host

**Goal:** Clicking any OpenBot agent, channel, or `Connect OpenBot` button opens the full interactive OpenBot extension UI right inside T3 Code's main pane — with sign-in, live streaming chat, question cards, approvals, attachments, agent threads, channels, and settings.

### Files to create

- `apps/web/src/routes/_chat.openbot.tsx`
  - Standard TanStack Router file route `createFileRoute("/_chat/openbot")` (mirroring `apps/web/src/routes/_chat.issues.tsx`).
  - `validateSearch` parses:
    - `kind?: "agent" | "channel"`
    - `id?: string`
    - `task?: string`
    - `view?: "sign-in" | "settings" | "new-agent" | "agent-settings"`
  - Renders `<SidebarInset className="flex h-dvh min-w-0 flex-1 flex-col overflow-hidden"><OpenBotWorkspaceView ... /></SidebarInset>`.
- `apps/web/src/openbot/OpenBotWorkspaceView.tsx`
  - Syncs URL search params (`kind`, `id`, `task`, `view`) -> `bridge.openAgent(...)` / `bridge.openChannel(...)` / `bridge.openSignIn()` / `bridge.openSettings()`.
  - Creates a full-height container `<div ref={hostRef} className="min-h-0 flex-1 overflow-hidden" />`.
  - Attaches an open Shadow Root once, mounts `mountOpenBotView(shadowRoot, { bridge, colorScheme, onOpenExternal })`.
  - Subscribes to `useRenderedAppearance()` from `apps/web/src/hooks/useTheme.ts` and calls `mounted.setColorScheme(appearance)` live when theme switches.
  - Passes `onOpenExternal: (url) => window.desktopBridge?.openExternal(url) ?? window.open(url, "_blank", "noopener")`.
  - Includes a thin T3-native top bar (matching T3 Code's `--workspace-topbar-height` and macOS traffic-light safe spacing on collapsed sidebar / mobile `SidebarTrigger`) with agent/server title, connection status, and quick actions (Settings, Sign out).
  - Imports `./vendor/openbot-embed-host.css` once so `@font-face` and `@property` declarations are available in document scope.

### Route & navigation invariants

- When you navigate to `/openbot?kind=agent&id=...`:
  - `useShownThreadRouteTarget()` returns `null` -> `_chat.tsx` renders `<Outlet />` (our OpenBot view).
  - Clicking any T3 Code thread in the sidebar navigates back to `/$environmentId/$threadId` while `OpenBotProvider` keeps the WebRTC connection alive!
  - Opening T3 Code Settings (`Cmd+,`) overlays `/openbot` as a modal and returns cleanly to `/openbot` when closed.
  - Browser/Electron Back & Forward buttons (`Cmd+[` / `Cmd+]`) move seamlessly between T3 Code threads and OpenBot agents.
  - Reloading the window keeps you on `/openbot?kind=agent&id=...` (desktop hash routing).

### Verification Gate (Phase 4)

1. Run `vp run dev:web` once so TanStack Router regenerates `apps/web/src/routeTree.gen.ts` with `_chat.openbot`.
2. `vp run check apps/web/src/openbot apps/web/src/routes/_chat.openbot.tsx` passes with 0 errors.
3. Live test with `node scripts/openbot-proxy.mjs` running + custom frontend loaded in T3 Code Desktop:
   - Click `Connect OpenBot` -> enter OpenBot email -> receive & submit 8-char email code -> sign-in persists across reload.
   - Verify your OpenBot server connects via WebRTC/TeamRelay and lists agents above the thread list.
   - Click an agent -> chat history loads in T3 Code's main pane -> send a real message -> live streaming response renders cleanly.
   - Switch to a T3 Code coding thread -> switch back to the OpenBot agent -> no reconnect delay, chat state intact.
   - Toggle T3 Code Light / Dark theme -> OpenBot pane switches theme cleanly with no broken colors or CSS leaks into T3 Code.

---

## Phase 5 — Ergonomics, Auto-Start Proxy & Final Hardening

**Goal:** Make everyday usage effortless so no manual terminal commands are needed to use T3 OpenBot.

### Tasks

1. **macOS LaunchAgent helper (`scripts/install-openbot-proxy-agent.mjs` + `--uninstall`):**
   - Optional one-command installer writing `~/Library/LaunchAgents/local.t3-openbot.proxy.plist` to keep `scripts/openbot-proxy.mjs` running automatically at login on `127.0.0.1:28425` (logs to `~/Library/Logs/t3-openbot-proxy.log`).
   - Do **not** auto-install without running the script explicitly; print exact install/uninstall commands in `T3_OPENBOT.md`.
2. **Sidebar UX polish:**
   - Unread count aggregation badge on collapsed `"OpenBot"` header (so even when collapsed, you immediately see if an OpenBot agent needs you!).
   - Attention dot when an OpenBot agent has a pending question (`pendingPromptCount > 0`) — critical for `factory-bot` approval/question cards!
   - Server switcher popover right in the `"OpenBot"` header if multiple servers exist.
   - Compact-sidebar theme compatibility check (if a custom compact sidebar theme is active in `~/.t3/userdata/themes/`, verify padding, font sizes, and row heights look crisp in both default and compact sidebar themes).
3. **Production static build workflow:**
   - Verify `cd apps/web && vp build` produces a self-contained `apps/web/dist` that works via **View -> Use Custom Frontend...** -> Browse to `<repo-root>/apps/web/dist` (so Vite dev server does not need to stay running every day).
4. **Update `T3_OPENBOT.md`** with concise daily-use instructions (start proxy / LaunchAgent, load `apps/web/dist` in T3 Code Desktop, how to update T3 Code & OpenBot).

### Verification Gate (Phase 5)

1. `vp run check apps/web/src/openbot apps/web/src/routes/_chat.openbot.tsx apps/web/src/AppRoot.tsx apps/web/src/components/Sidebar.tsx` passes with 0 errors.
2. `cd apps/web && vp build` succeeds cleanly.
3. Static `apps/web/dist` loads in T3 Code Desktop without Vite running; agents appear above thread list; chat, theme switch, reload, and switching back to T3 threads all work cleanly.
4. `git status` is clean of secrets, `.openbot-src/`, session tokens, and machine-local scratch files.
