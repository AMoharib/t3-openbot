import type { OpenBotBridge, OpenBotMountedView, OpenBotMountOptions } from "../openbot-api.types";

export type * from "../openbot-api.types";

export function createOpenBotBridge(options?: { readonly apiBaseUrl?: string }): OpenBotBridge;

export function mountOpenBotView(
  shadowRoot: ShadowRoot,
  options: OpenBotMountOptions,
): OpenBotMountedView;
