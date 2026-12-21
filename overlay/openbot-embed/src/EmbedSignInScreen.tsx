import type { CentralAuthState } from "@openbot/contracts/ipc";
import { Button } from "@openbot/ui";
import { AccountLogin } from "@openbot/ui/features/account/AccountLogin";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { accountApiHost, type ConnectionBlock } from "@openbot-ext/account";

interface EmbedSignInScreenProps {
  login: CentralAuthState;
  connectionBlock: ConnectionBlock | null;
  proxyOffline: boolean;
  onRetry: () => Promise<void>;
  onRequestEmailCode: (email: string) => Promise<void>;
  onVerifyEmailCode: (challengeId: string, code: string, referralCode?: string) => Promise<void>;
  onReset: () => Promise<void>;
}

export function EmbedSignInScreen(props: EmbedSignInScreenProps): JSX.Element {
  const variant = import.meta.env.DEV ? "dev" : "production";
  return (
    <div class="ext-login ext-embed-signin">
      <Show when={props.proxyOffline}>
        <div class="ext-state" role="alert">
          <p>
            OpenBot API proxy is offline. Start it with <code>node scripts/openbot-proxy.mjs</code>{" "}
            (127.0.0.1:28425).
          </p>
          <Button type="button" onClick={() => void props.onRetry()}>
            Retry
          </Button>
        </div>
      </Show>
      <Show when={!props.proxyOffline}>
        <AccountLogin
          variant={variant}
          state={props.login}
          onRetry={props.onRetry}
          onRequestEmailCode={props.onRequestEmailCode}
          onVerifyEmailCode={props.onVerifyEmailCode}
          onReset={props.onReset}
          embedHumanCheck
          inviteField
        />
        <p class="ext-muted ext-embed-api-host">API: {accountApiHost()}</p>
      </Show>
    </div>
  );
}
