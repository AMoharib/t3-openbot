import { formatLocale, loadLocale, localeDirection, resolveLocale } from "@openbot/i18n";
import { AgentAvatar } from "@openbot/ui/features/agents/AgentAvatar";
import { TextProvider } from "@openbot/ui/text";
import { render } from "@solidjs/web";
import { createSignal, onCleanup, Show } from "solid-js";
import "@openbot-ext/extension.css";
import { avatarAgent } from "@openbot-ext/agent-look";
import { syncIconAnimations } from "@openbot-ext/icon-animations";
import { useStorageArea } from "@openbot-ext/extension-storage";

import { BridgeController, createOpenBotBridge } from "./bridge-controller";
import { createLocalStorageArea, installChromeShim } from "./chrome-shim";
import { EmbedApp } from "./EmbedApp";
import type { OpenBotAvatarMountOptions, OpenBotMountOptions, OpenBotMountedView } from "./types";

installChromeShim(createLocalStorageArea());
useStorageArea(createLocalStorageArea());

const locale = resolveLocale("system", navigator.language);
document.documentElement.lang = locale;
document.documentElement.dir = localeDirection(locale);
void loadLocale(locale).catch(() => undefined);
syncIconAnimations();

export { createOpenBotBridge };
export type {
  OpenBotActiveChannel,
  OpenBotActiveChat,
  OpenBotActiveView,
  OpenBotAgentSummary,
  OpenBotAvatarMountOptions,
  OpenBotBridge,
  OpenBotChannelSummary,
  OpenBotChatMessage,
  OpenBotConnectionStatus,
  OpenBotFolderSummary,
  OpenBotHostSummary,
  OpenBotMountOptions,
  OpenBotMountedView,
  OpenBotPendingPrompt,
  OpenBotSnapshot,
} from "./types";

export function mountOpenBotAvatar(
  container: HTMLElement,
  options: OpenBotAvatarMountOptions,
): { dispose(): void } {
  const controller = options.bridge as BridgeController;
  const size = options.size ?? 32;
  const host = document.createElement("div");
  host.style.width = `${size}px`;
  host.style.height = `${size}px`;
  host.style.display = "block";
  host.style.position = "relative";
  host.style.overflow = "hidden";
  host.style.flexShrink = "0";
  host.style.pointerEvents = "none";

  // PlushBot always renders at 100x100px with internal margin; center and scale slightly tighter so plushies fill the row.
  const scaler = document.createElement("div");
  scaler.style.width = "100px";
  scaler.style.height = "100px";
  scaler.style.position = "absolute";
  scaler.style.top = "50%";
  scaler.style.left = "50%";
  scaler.style.transformOrigin = "center center";
  scaler.style.transform = `translate(-50%, -50%) scale(${(size * 1.1) / 100})`;
  scaler.style.display = "flex";
  scaler.style.alignItems = "center";
  scaler.style.justifyContent = "center";
  host.appendChild(scaler);
  container.appendChild(host);

  const disposeRender = render(() => {
    const [rev, setRev] = createSignal(0);
    const unsub = controller.subscribe(() => setRev((v) => v + 1));
    onCleanup(unsub);
    const agentProps = () => {
      void rev();
      const ws = controller.getWorkspace();
      const agent = ws?.state.agents.find((entry) => entry.id === options.agentId);
      if (!ws || !agent) return null;
      return avatarAgent(agent, ws.state);
    };
    return (
      <Show when={agentProps()}>
        {(props) => (
          <AgentAvatar
            agent={props()}
            motion="idle"
            transition="cut"
            followPointer={false}
            paused={true}
            style={{ width: "100px", height: "100px", display: "block" }}
          />
        )}
      </Show>
    );
  }, scaler);

  return {
    dispose() {
      disposeRender();
      host.remove();
    },
  };
}

function applyColorScheme(host: HTMLElement, scheme: "light" | "dark"): void {
  const shadowHost =
    host.getRootNode() instanceof ShadowRoot ? (host.getRootNode() as ShadowRoot).host : null;
  if (scheme === "light") {
    host.setAttribute("data-openbot-color-scheme", "light");
    shadowHost?.setAttribute("data-openbot-color-scheme", "light");
  } else {
    host.removeAttribute("data-openbot-color-scheme");
    shadowHost?.removeAttribute("data-openbot-color-scheme");
  }
}

export function mountOpenBotView(
  shadowRoot: ShadowRoot,
  options: OpenBotMountOptions,
): OpenBotMountedView {
  const host = document.createElement("div");
  host.className = "openbot-shadow-root";
  host.style.width = "100%";
  host.style.height = "100%";
  host.style.position = "relative";
  shadowRoot.appendChild(host);

  const cssUrl = new URL("./openbot-embed.css", import.meta.url).href;
  const styleEl = document.createElement("style");
  let fallbackLink: HTMLLinkElement | null = null;
  shadowRoot.appendChild(styleEl);
  void fetch(cssUrl, { credentials: "same-origin" })
    .then(async (response) => {
      if (!response.ok) throw new Error(`CSS HTTP ${response.status}`);
      styleEl.textContent = await response.text();
    })
    .catch(() => {
      fallbackLink = document.createElement("link");
      fallbackLink.rel = "stylesheet";
      fallbackLink.href = cssUrl;
      shadowRoot.appendChild(fallbackLink);
    });

  applyColorScheme(host, options.colorScheme);

  const controller = options.bridge as BridgeController;
  const mountPoint = document.createElement("div");
  mountPoint.id = "openbot-embed-root";
  host.appendChild(mountPoint);

  const disposeRender = render(
    () => (
      <TextProvider locale={locale} formatLocale={formatLocale("system", navigator.language)}>
        <EmbedApp controller={controller} />
      </TextProvider>
    ),
    mountPoint,
  );

  return {
    setColorScheme(scheme) {
      applyColorScheme(host, scheme);
    },
    dispose() {
      disposeRender();
      host.remove();
      styleEl.remove();
      fallbackLink?.remove();
    },
  };
}
