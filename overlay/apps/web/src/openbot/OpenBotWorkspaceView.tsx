/* oxlint-disable t3code/no-unreasoned-state-sync -- OpenBot runs in an external Solid store; this view bridges URL search params and optional Shadow DOM settings screens. */
/* oxlint-disable react/exhaustive-effect-dependencies -- embed mounts once per bridge/mode; theme is updated via setColorScheme */
import { useNavigate } from "@tanstack/react-router";
import { T, useGT } from "gt-react";
import {
  CheckIcon,
  ChevronDownIcon,
  EllipsisIcon,
  HashIcon,
  LogOutIcon,
  PlusIcon,
  RefreshCwIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
} from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";

import {
  WorkspaceBreadcrumb,
  WorkspaceBreadcrumbItem,
  WorkspaceBreadcrumbSeparator,
} from "../components/WorkspaceBreadcrumb";
import { WorkspacePageHeader } from "../components/WorkspacePageHeader";
import { Button } from "../components/ui/button";
import {
  Menu,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "../components/ui/menu";
import { Spinner } from "../components/ui/spinner";
import { isElectron } from "../env";
import { useRenderedAppearance } from "../hooks/useTheme";
import { OpenBotAvatar } from "./OpenBotAvatar";
import { OpenBotChatView } from "./OpenBotChatView";
import { useOpenBotBridge, useOpenBotSnapshot } from "./OpenBotProvider";
import { OpenBotSignInCard } from "./OpenBotSignInCard";
import { loadOpenBotEmbed } from "./loadOpenBotEmbed";
import type { OpenBotActiveChat, OpenBotBridge, OpenBotSnapshot } from "./openbot-api.types";
import "./vendor/openbot-embed-host.css";

export interface OpenBotWorkspaceSearch {
  kind?: "agent" | "channel";
  id?: string;
  task?: string;
  view?: "sign-in" | "settings" | "new-agent" | "agent-settings";
}

interface OpenBotWorkspaceViewProps {
  readonly search: OpenBotWorkspaceSearch;
}

const MAX_MENU_THREADS = 12;

export function OpenBotWorkspaceView({ search }: OpenBotWorkspaceViewProps) {
  const gt = useGT();
  const bridge = useOpenBotBridge();
  const snapshot = useOpenBotSnapshot();
  const hostRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef<{
    setColorScheme: (scheme: "light" | "dark") => void;
    dispose: () => void;
  } | null>(null);
  const appearance = useRenderedAppearance();
  const navigate = useNavigate();
  const searchKey = [search.view ?? "", search.kind ?? "", search.id ?? "", search.task ?? ""].join(
    "|",
  );
  const lastSearchKey = useRef("");

  const { status } = snapshot;
  const showSignIn = status === "signed_out" || status === "proxy_offline";
  const isUtilityView =
    search.view === "settings" || search.view === "new-agent" || search.view === "agent-settings";
  const showShadowUtility = status === "empty" || (status === "ready" && isUtilityView);

  const mode = search.kind === "channel" ? "channel" : "agent";
  const chat = mode === "agent" ? snapshot.activeChat : null;
  const agent = snapshot.agents.find((entry) => entry.id === search.id) ?? null;
  const channel = snapshot.channels.find((entry) => entry.id === search.id) ?? null;
  const conversationOpen = mode === "agent" ? chat !== null : snapshot.activeChannel !== null;

  useEffect(() => {
    if (!bridge || lastSearchKey.current === searchKey) return;
    lastSearchKey.current = searchKey;
    if (search.view === "sign-in") bridge.openSignIn();
    else if (search.view === "settings") bridge.openSettings();
    else if (search.view === "new-agent") bridge.openNewAgent();
    else if (search.view === "agent-settings" && search.id) bridge.openAgentSettings(search.id);
    else if (search.kind === "channel" && search.id) bridge.openChannel(search.id);
    else if (search.kind === "agent" && search.id) bridge.openAgent(search.id, search.task ?? null);
  }, [bridge, search, searchKey]);

  // Leaving OpenBot stops following the chat; otherwise its new replies would be marked as read unseen.
  useEffect(
    () => () => {
      lastSearchKey.current = "";
      bridge?.closeConversation();
    },
    [bridge],
  );

  // Closing one of OpenBot's own screens (settings, new agent) returns to T3 Code's chat view.
  useEffect(() => {
    if (!bridge || !isUtilityView || status !== "ready") return;
    const view = bridge.getSnapshot().activeView;
    if (view.kind === "agent") {
      void navigate({
        to: "/openbot",
        search: {
          kind: "agent",
          id: view.agentId,
          ...(view.taskId ? { task: view.taskId } : {}),
        },
        replace: true,
      });
    } else if (view.kind === "channel") {
      void navigate({
        to: "/openbot",
        search: { kind: "channel", id: view.channelId },
        replace: true,
      });
    } else if (view.kind === "home") {
      void navigate({ to: "/openbot", search: {}, replace: true });
    }
  }, [bridge, isUtilityView, navigate, snapshot.activeView, status]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !bridge || !showShadowUtility) return;
    const initialScheme = appearance;
    let disposed = false;
    const shadowRoot = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    void (async () => {
      const mod = await loadOpenBotEmbed();
      if (disposed) return;
      mountedRef.current = mod.mountOpenBotView(shadowRoot, {
        bridge,
        colorScheme: initialScheme,
        onOpenExternal: (url) => {
          if (isElectron && window.desktopBridge?.openExternal)
            window.desktopBridge.openExternal(url);
          else window.open(url, "_blank", "noopener");
        },
      });
    })();
    return () => {
      disposed = true;
      mountedRef.current?.dispose();
      mountedRef.current = null;
    };
  }, [bridge, showShadowUtility]);

  useEffect(() => {
    mountedRef.current?.setColorScheme(appearance);
  }, [appearance]);

  const title =
    search.view === "settings"
      ? gt`Settings`
      : search.view === "new-agent"
        ? gt`New agent`
        : (agent?.name ?? channel?.name ?? null);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
      <WorkspacePageHeader electron={isElectron} className="relative bg-background">
        <WorkspaceBreadcrumb ariaLabel={gt`OpenBot location`} className="flex-1 overflow-hidden">
          <WorkspaceBreadcrumbItem current={title === null}>OpenBot</WorkspaceBreadcrumbItem>
          {title !== null && !showSignIn ? (
            <>
              <WorkspaceBreadcrumbSeparator />
              <WorkspaceBreadcrumbItem current className="gap-2">
                {agent && search.view !== "settings" && search.view !== "new-agent" ? (
                  <OpenBotAvatar agent={agent} size={20} showStatusBadge={false} />
                ) : channel && !isUtilityView ? (
                  <HashIcon className="size-4 shrink-0 text-muted-foreground" />
                ) : null}
                <h1 className="min-w-0 truncate">{title}</h1>
              </WorkspaceBreadcrumbItem>
              {search.view === "agent-settings" ? (
                <>
                  <WorkspaceBreadcrumbSeparator />
                  <WorkspaceBreadcrumbItem current>{gt`Settings`}</WorkspaceBreadcrumbItem>
                </>
              ) : null}
              {!isUtilityView && status === "ready" && chat?.threads ? (
                <>
                  <WorkspaceBreadcrumbSeparator />
                  <WorkspaceBreadcrumbItem className="min-w-0 shrink">
                    <ThreadMenu bridge={bridge} chat={chat} />
                  </WorkspaceBreadcrumbItem>
                </>
              ) : null}
            </>
          ) : null}
        </WorkspaceBreadcrumb>
        {status === "loading" || showSignIn ? null : (
          <OpenBotMenu
            bridge={bridge}
            snapshot={snapshot}
            agentId={mode === "agent" && !isUtilityView ? (agent?.id ?? null) : null}
          />
        )}
      </WorkspacePageHeader>
      {showSignIn ? (
        <OpenBotSignInCard bridge={bridge} snapshot={snapshot} />
      ) : showShadowUtility ? (
        <div ref={hostRef} className="min-h-0 flex-1 overflow-hidden" />
      ) : status === "failed" ? (
        <CenteredNotice>
          <p className="text-base font-medium text-foreground">
            <T>Could not connect to OpenBot</T>
          </p>
          {snapshot.error ? <p className="max-w-md wrap-anywhere">{snapshot.error}</p> : null}
          <Button type="button" size="sm" variant="outline" onClick={() => void bridge?.retry()}>
            <RefreshCwIcon />
            <T>Try again</T>
          </Button>
        </CenteredNotice>
      ) : status !== "ready" ? (
        <CenteredNotice>
          <span className="flex items-center gap-2">
            <Spinner size="sm" />
            {snapshot.activeHostName
              ? gt`Connecting to ${{ name: snapshot.activeHostName }}…`
              : gt`Connecting to OpenBot…`}
          </span>
        </CenteredNotice>
      ) : conversationOpen ? (
        <OpenBotChatView bridge={bridge} snapshot={snapshot} mode={mode} />
      ) : (
        <CenteredNotice>
          <T>Select an agent in the sidebar to start chatting.</T>
        </CenteredNotice>
      )}
    </div>
  );
}

function CenteredNotice({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

function ThreadMenu({
  bridge,
  chat,
}: {
  readonly bridge: OpenBotBridge | null;
  readonly chat: OpenBotActiveChat;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  const threads = chat.threads ?? [];
  const current = threads.find((thread) => thread.id === chat.taskId);
  const open = (taskId: string | null) => {
    bridge?.openAgent(chat.agentId, taskId);
    void navigate({
      to: "/openbot",
      search: { kind: "agent", id: chat.agentId, ...(taskId ? { task: taskId } : {}) },
    });
  };
  const label = chat.draftThread
    ? gt`New thread`
    : chat.taskId === null
      ? gt`Main chat`
      : (current?.title ?? gt`Thread`);
  return (
    <Menu>
      <MenuTrigger
        render={
          <button
            type="button"
            className="inline-flex min-w-0 max-w-full cursor-pointer items-center gap-1 rounded-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-popup-open:text-foreground"
          />
        }
      >
        <span className="min-w-0 truncate">{label}</span>
        <ChevronDownIcon className="size-3.5 shrink-0" />
      </MenuTrigger>
      <MenuPopup align="start" className="w-72">
        <MenuItem onClick={() => bridge?.newThread(chat.agentId)}>
          <PlusIcon />
          <T>New thread</T>
        </MenuItem>
        <MenuSeparator />
        <MenuItem onClick={() => open(null)}>
          <span className="min-w-0 flex-1 truncate">{gt`Main chat`}</span>
          {chat.taskId === null && !chat.draftThread ? <CheckIcon /> : null}
        </MenuItem>
        {threads.length > 0 ? (
          <MenuGroup>
            <MenuGroupLabel>{gt`Threads`}</MenuGroupLabel>
            {threads.slice(0, MAX_MENU_THREADS).map((thread) => (
              <MenuItem key={thread.id} onClick={() => open(thread.id)}>
                <span className="min-w-0 flex-1 truncate">{thread.title}</span>
                {thread.working ? <Spinner size="sm" aria-label={gt`Working`} /> : null}
                {thread.id === chat.taskId ? <CheckIcon /> : null}
              </MenuItem>
            ))}
          </MenuGroup>
        ) : null}
      </MenuPopup>
    </Menu>
  );
}

function OpenBotMenu({
  bridge,
  snapshot,
  agentId,
}: {
  readonly bridge: OpenBotBridge | null;
  readonly snapshot: OpenBotSnapshot;
  readonly agentId: string | null;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            type="button"
            size="icon-sm"
            variant="ghost-muted"
            aria-label={gt`OpenBot options`}
          />
        }
      >
        <EllipsisIcon />
      </MenuTrigger>
      <MenuPopup align="end" className="w-60">
        {snapshot.status === "ready" ? (
          <>
            {agentId ? (
              <MenuItem
                onClick={() =>
                  void navigate({ to: "/openbot", search: { view: "agent-settings", id: agentId } })
                }
              >
                <SlidersHorizontalIcon />
                <T>Agent settings</T>
              </MenuItem>
            ) : null}
            <MenuItem
              onClick={() => void navigate({ to: "/openbot", search: { view: "settings" } })}
            >
              <SettingsIcon />
              <T>OpenBot settings</T>
            </MenuItem>
            <MenuSeparator />
          </>
        ) : null}
        {snapshot.hosts.length > 1 ? (
          <>
            <MenuGroup>
              <MenuGroupLabel>{gt`Server`}</MenuGroupLabel>
              {snapshot.hosts.map((host) => (
                <MenuItem
                  key={host.hostId}
                  onClick={() => {
                    if (host.hostId === snapshot.activeHostId) return;
                    // Agents belong to one server, so the open chat does not carry over.
                    bridge?.closeConversation();
                    void bridge?.selectHost(host.hostId);
                    void navigate({ to: "/openbot", search: {} });
                  }}
                >
                  <span className="min-w-0 flex-1 truncate">{host.name}</span>
                  {host.hostId === snapshot.activeHostId ? <CheckIcon /> : null}
                </MenuItem>
              ))}
            </MenuGroup>
            <MenuSeparator />
          </>
        ) : null}
        {snapshot.userEmail ? (
          <p className="truncate px-2 py-1 text-xs text-muted-foreground">{snapshot.userEmail}</p>
        ) : null}
        <MenuItem onClick={() => void bridge?.signOut()}>
          <LogOutIcon />
          <T>Sign out</T>
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
