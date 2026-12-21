import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useGT } from "gt-react";

import { cn } from "../lib/utils";
import { loadOpenBotEmbed } from "./loadOpenBotEmbed";
import { useOpenBotBridge } from "./OpenBotProvider";
import type { OpenBotAgentSummary } from "./openbot-api.types";

interface OpenBotAvatarProps {
  readonly agent: OpenBotAgentSummary;
  readonly size?: number;
  readonly showStatusBadge?: boolean;
  readonly className?: string;
}

export function OpenBotAvatar({
  agent,
  size = 34,
  showStatusBadge = true,
  className,
}: OpenBotAvatarProps) {
  const gt = useGT();
  const bridge = useOpenBotBridge();
  const mountRef = useRef<HTMLDivElement>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- mounts OpenBot's real static AgentAvatar into a dedicated empty DOM node
  useEffect(() => {
    const el = mountRef.current;
    if (!el || !bridge || agent.avatarUrl) return;
    let disposed = false;
    let handle: { dispose(): void } | null = null;
    void loadOpenBotEmbed()
      .then((mod) => {
        if (disposed || !el.isConnected) return;
        handle = mod.mountOpenBotAvatar(el, { bridge, agentId: agent.id, size });
      })
      .catch(() => undefined);
    return () => {
      disposed = true;
      handle?.dispose();
    };
  }, [bridge, agent.id, agent.avatarUrl, size]);

  const isFailed = agent.status === "failed";
  const isWorking = agent.status === "working";
  const hasPrompt = agent.pendingPromptCount > 0;

  return (
    <div
      className={cn("relative shrink-0 select-none", className)}
      style={{ width: size, height: size }}
    >
      {agent.avatarUrl ? (
        <img src={agent.avatarUrl} alt="" className="size-full rounded-xl object-cover" />
      ) : (
        <div ref={mountRef} className="size-full" style={{ width: size, height: size }} />
      )}

      {showStatusBadge && isFailed && !hasPrompt ? (
        <span
          aria-label={gt`Failed`}
          className="absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full border-2 border-sidebar bg-error text-white shadow-sm"
        >
          <X className="size-2.5" strokeWidth={3} />
        </span>
      ) : showStatusBadge && hasPrompt ? (
        <span
          aria-label={gt`Needs input`}
          className="absolute -right-0.5 -bottom-0.5 flex size-3.5 items-center justify-center rounded-full border-2 border-sidebar bg-warning text-3xs font-bold text-black"
        >
          ?
        </span>
      ) : showStatusBadge && isWorking ? (
        <span
          aria-label={gt`Working`}
          className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-sidebar bg-primary animate-pulse"
        />
      ) : null}
    </div>
  );
}
