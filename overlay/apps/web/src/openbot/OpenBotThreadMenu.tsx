import { matchComposerThreadItems } from "@t3tools/client-runtime/composerThreadItems";
import { useGT, useMessages } from "gt-react";
import { type RefObject, useState } from "react";

import {
  ComposerCommandMenu,
  type ComposerCommandItem,
} from "../components/chat/ComposerCommandMenu";
import { ComposerCommandMenuLayer } from "../components/chat/ComposerCommandMenuLayer";
import { useNowMinute } from "../hooks/useNowMinute";
import { useTheme } from "../hooks/useTheme";
import { useVisibleThreadShells } from "../state/entities";
import { useEnvironmentIdentities, usePrimaryEnvironmentId } from "../state/environments";
import { threadOpens } from "../state/threadOpens";

const RECENT_COUNT = 6;

export type ThreadMenuItem = Extract<ComposerCommandItem, { type: "thread" }>;

/** The T3 Code threads an `@` can mention, on every machine this app is connected to. */
export function useThreadMenuItems(query: string | null): readonly ThreadMenuItem[] {
  const gt = useGT();
  const messages = useMessages();
  const shells = useVisibleThreadShells(query !== null);
  const environmentId = usePrimaryEnvironmentId();
  const machines = new Map(
    useEnvironmentIdentities().map((entry) => [entry.environmentId, entry.label]),
  );
  const nowMinute = useNowMinute();
  if (query === null) return [];
  if (query && environmentId) {
    return matchComposerThreadItems(
      {
        shells,
        environmentId,
        linkedEnvironments: machines,
        excludeThreadId: null,
        query,
        now: Date.parse(`${nowMinute}:00.000Z`),
        threadOpens,
      },
      messages,
    );
  }
  // A bare `@` offers the threads used last.
  return shells
    .filter((shell) => shell.archivedAt === null && shell.lineage.parentThreadId === null)
    .toSorted((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .slice(0, RECENT_COUNT)
    .map((shell) => {
      const machine = machines.get(shell.environmentId);
      return {
        id: `thread:${shell.environmentId}:${shell.id}`,
        type: "thread" as const,
        thread: { environmentId: shell.environmentId, threadId: shell.id },
        label: shell.title,
        description:
          machine && shell.environmentId !== environmentId
            ? gt`Thread on ${{ machine }}`
            : gt`Thread`,
      };
    });
}

export function OpenBotThreadMenu(props: {
  readonly listId: string;
  readonly formRef: RefObject<HTMLFormElement | null>;
  readonly items: readonly ThreadMenuItem[];
  readonly activeId: string | null;
  readonly onActiveChange: (id: string | null) => void;
  readonly onSelect: (item: ThreadMenuItem) => void;
  readonly onDismiss: () => void;
}) {
  const { resolvedTheme } = useTheme();
  const [anchor] = useState(() => props.formRef.current);
  return (
    <ComposerCommandMenuLayer anchor={anchor}>
      <ComposerCommandMenu
        listId={props.listId}
        composerFormRef={props.formRef}
        items={[...props.items]}
        resolvedTheme={resolvedTheme}
        isLoading={false}
        triggerKind="path"
        activeItemId={props.activeId}
        onHighlightedItemChange={props.onActiveChange}
        onSelect={(item) => {
          if (item.type === "thread") props.onSelect(item);
        }}
        onDismiss={props.onDismiss}
      />
    </ComposerCommandMenuLayer>
  );
}
