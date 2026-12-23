import { useGT } from "gt-react";
import { RefreshCwIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "../components/ui/button";
import { Spinner } from "../components/ui/spinner";
import { toastManager } from "../components/ui/toast";
import type { OpenBotData } from "./useOpenBotData";

export function showOpenBotError(title: string, error: unknown): void {
  toastManager.add({
    type: "error",
    title,
    ...(error instanceof Error && error.message ? { description: error.message } : {}),
  });
}

/** A scrolling page as wide as the chat, so switching tabs does not move the content. */
export function OpenBotPage({ children }: { readonly children: ReactNode }) {
  return (
    <div className="chat-composer-lane min-h-0 flex-1 overflow-y-auto overscroll-y-contain scrollbar-gutter-both py-5">
      <div className="mx-auto flex min-h-full w-full min-w-0 max-w-(--chat-content-max-width) flex-col gap-4">
        {children}
      </div>
    </div>
  );
}

export function OpenBotSection({
  title,
  action,
  children,
}: {
  readonly title: string;
  readonly action?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex h-7 items-center justify-between gap-3 px-1">
        <h2 className="text-sm font-medium text-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function OpenBotRows({ children }: { readonly children: ReactNode }) {
  return (
    <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/80">
      {children}
    </ul>
  );
}

/** Shows the loaded list, or why there is nothing to show. */
export function OpenBotLoaded<T>({
  source,
  empty,
  children,
}: {
  readonly source: OpenBotData<readonly T[]>;
  readonly empty: string;
  readonly children: (items: readonly T[]) => ReactNode;
}) {
  const gt = useGT();
  if (source.data !== null && source.data.length > 0) return children(source.data);
  if (source.error !== null) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-10 text-center text-sm text-muted-foreground">
        <p className="max-w-md wrap-anywhere">{source.error}</p>
        <Button type="button" size="sm" variant="outline" onClick={source.reload}>
          <RefreshCwIcon />
          {gt`Try again`}
        </Button>
      </div>
    );
  }
  if (source.data === null) {
    return (
      <div role="status" className="flex justify-center py-10 text-muted-foreground">
        <Spinner size="sm" aria-label={gt`Loading`} />
      </div>
    );
  }
  return (
    <p className="rounded-xl border border-dashed border-border px-6 py-8 text-center text-sm text-balance text-muted-foreground">
      {empty}
    </p>
  );
}
