import type {
  OpenBotAvatarMountOptions,
  OpenBotBridge,
  OpenBotMountedView,
  OpenBotMountOptions,
} from "./openbot-api.types";

export interface OpenBotModule {
  createOpenBotBridge(options?: { readonly apiBaseUrl?: string }): OpenBotBridge;
  mountOpenBotView(shadowRoot: ShadowRoot, options: OpenBotMountOptions): OpenBotMountedView;
  mountOpenBotAvatar(
    container: HTMLElement,
    options: OpenBotAvatarMountOptions,
  ): { dispose(): void };
}
