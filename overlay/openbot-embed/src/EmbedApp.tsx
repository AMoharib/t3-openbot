import { saveAnalyticsAnswer } from "@openbot-ext/account";
import { AgentSettingsScreen } from "@openbot-ext/AgentSettingsScreen";
import { ChannelScreen } from "@openbot-ext/ChannelScreen";
import { ChatScreen } from "@openbot-ext/ChatScreen";
import { ConnectingScreen } from "@openbot-ext/ConnectingScreen";
import { NewAgentScreen } from "@openbot-ext/NewAgentScreen";
import { NewChannelScreen } from "@openbot-ext/NewChatItemScreens";
import { NoServersScreen } from "@openbot-ext/NoServersScreen";
import { SettingsScreen } from "@openbot-ext/SettingsScreen";
import type { JSX } from "@solidjs/web";
import { createSignal, Match, onCleanup, Show, Switch } from "solid-js";
import type { BridgeController } from "./bridge-controller";
import { EmbedSignInScreen } from "./EmbedSignInScreen";

export function EmbedApp(props: { controller: BridgeController }): JSX.Element {
  const controller = props.controller;
  const [snapshot, setSnapshot] = createSignal(controller.getSnapshot());
  const unsubscribe = controller.subscribe(() => setSnapshot(controller.getSnapshot()));
  onCleanup(unsubscribe);

  const view = () => snapshot().activeView;
  const login = () => {
    void snapshot();
    return controller.getLogin();
  };
  const session = () => {
    void snapshot();
    return controller.getSession();
  };
  const serverState = () => {
    void snapshot();
    return controller.getServerState();
  };
  const currentWorkspace = () => {
    void snapshot();
    return controller.getWorkspace();
  };
  const currentScreen = () => {
    void snapshot();
    return controller.getScreen();
  };
  const pushed = () => {
    void snapshot();
    return controller.isPushed();
  };

  return (
    <main class="ext-app openbot-embed-root">
      <Switch>
        <Match when={view().kind === "sign-in"}>
          <EmbedSignInScreen
            login={login()}
            connectionBlock={null}
            proxyOffline={snapshot().status === "proxy_offline"}
            onRetry={() => controller.retry()}
            onRequestEmailCode={(email) => controller.requestEmailCode(email)}
            onVerifyEmailCode={(challengeId, code, referral) =>
              controller.verifyEmailCode(challengeId, code, referral)
            }
            onReset={() => controller.resetSignIn()}
          />
        </Match>
        <Match when={view().kind === "connecting" || snapshot().status === "empty"}>
          <Switch>
            <Match when={snapshot().status === "empty" && session()}>
              {(currentSession) => (
                <NoServersScreen
                  user={currentSession().user}
                  onRetry={() => controller.listServersAgain()}
                  onSignOut={() => void controller.signOut()}
                />
              )}
            </Match>
            <Match when={serverState().hosts.length > 0 && session()}>
              {(currentSession) => {
                const host = () => {
                  const s = serverState();
                  return s.hosts.find((entry) => entry.hostId === s.hostId) ?? s.hosts[0]!;
                };
                return (
                  <ConnectingScreen
                    hosts={serverState().hosts}
                    host={host()}
                    user={currentSession().user}
                    failure={serverState().status === "failed" ? serverState().message : null}
                    onSelectHost={(hostId) => void controller.selectHost(hostId)}
                    onRetry={() => void controller.retryHost()}
                    onSignOut={() => void controller.signOut()}
                  />
                );
              }}
            </Match>
          </Switch>
        </Match>
        <Match when={currentWorkspace()}>
          {(workspace) => (
            <div class="ext-stack" data-pushed={pushed() ? "" : undefined}>
              <section class="ext-layer ext-chat-layer" inert={false}>
                <Show when={currentScreen()} keyed>
                  {(shown) => (
                    <Switch>
                      <Match when={shown.kind === "new-agent"}>
                        <NewAgentScreen
                          workspace={workspace()}
                          onClose={() => controller.back()}
                          onCreated={(agentId) => controller.openAgent(agentId)}
                        />
                      </Match>
                      <Match when={shown.kind === "new-channel"}>
                        <NewChannelScreen
                          workspace={workspace()}
                          onClose={() => controller.back()}
                          onCreated={(channelId) => controller.openChannel(channelId)}
                        />
                      </Match>
                      <Match when={shown.kind === "settings"}>
                        <SettingsScreen
                          canShare={false}
                          onBack={() => controller.back()}
                          onAnalyticsChanged={(enabled) => {
                            const token = controller.getSession()?.token;
                            if (token) void saveAnalyticsAnswer(token, enabled);
                          }}
                        />
                      </Match>
                      <Match when={shown.kind === "agent-settings" ? shown.agentId : undefined}>
                        {(agentId) => (
                          <AgentSettingsScreen
                            workspace={workspace()}
                            settings={workspace().settings}
                            agentId={agentId()}
                            onClose={() => controller.back()}
                          />
                        )}
                      </Match>
                      <Match when={shown.kind === "channel"}>
                        <ChannelScreen
                          workspace={workspace()}
                          onBack={() => controller.back()}
                          onOpenAgent={(agentId) => controller.openAgent(agentId)}
                        />
                      </Match>
                      <Match when={workspace().state.chat}>
                        <ChatScreen
                          workspace={workspace()}
                          onBack={() => controller.back()}
                          onOpenSettings={(agentId) => controller.openAgentSettings(agentId)}
                          onOpen={(agentId, taskId) => controller.openAgent(agentId, taskId)}
                        />
                      </Match>
                    </Switch>
                  )}
                </Show>
              </section>
            </div>
          )}
        </Match>
      </Switch>
    </main>
  );
}
