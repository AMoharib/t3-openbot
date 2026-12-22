import type { ScopedThreadRef } from "@t3tools/contracts";
import {
  formatThreadLink,
  replaceThreadLinks,
  threadLinkLabelText,
  type ThreadLink,
} from "@t3tools/shared/threadLinks";

/** The threads mentioned in a draft, by the text after their `@`. */
export type ThreadMentions = ReadonlyMap<string, ScopedThreadRef>;

/** The `@` word the caret is in. */
export function mentionTrigger(text: string, caret: number) {
  const match = /(?:^|\s)@([^\s@]*)$/.exec(text.slice(0, caret));
  return match ? { start: caret - match[1]!.length - 1, query: match[1]! } : null;
}

const sameThread = (left: ScopedThreadRef, right: ScopedThreadRef) =>
  left.environmentId === right.environmentId && left.threadId === right.threadId;

/** The text to write for a thread. A second thread with the same title gets a number. */
export function mentionLabel(title: string, ref: ScopedThreadRef, mentions: ThreadMentions) {
  const base = title.replace(/\s+/g, " ").trim();
  let label = base;
  for (let n = 2; ; n += 1) {
    const taken = mentions.get(label);
    if (!taken || sameThread(taken, ref)) return label;
    label = `${base} (${n})`;
  }
}

/** Turns each `@title` into a link that names the thread's machine, so an agent elsewhere can read it. */
export function linkThreadMentions(text: string, mentions: ThreadMentions): string {
  if (mentions.size === 0) return text;
  const labels = [...mentions.keys()]
    .sort((left, right) => right.length - left.length)
    .map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text.replace(
    new RegExp(`(?<!\\S)@(${labels.join("|")})(?![\\p{L}\\p{N}_])`, "gu"),
    (_match, label: string) => formatThreadLink(mentions.get(label)!, label),
  );
}

export type MessagePart =
  | { readonly key: string; readonly text: string }
  | { readonly key: string; readonly link: ThreadLink; readonly label: string | null };

/** A sent message as plain text and the thread links in it. */
export function splitThreadLinks(text: string): MessagePart[] {
  const links: { link: ThreadLink; label: string | null }[] = [];
  const marked = replaceThreadLinks(text.replaceAll("\0", ""), (link, label) => {
    links.push({ link, label: label ? threadLinkLabelText(label) : null });
    return "\0";
  });
  return marked.split("\0").flatMap((part, index): MessagePart[] => {
    const link = links[index];
    return [
      ...(part ? [{ key: `text-${index}`, text: part }] : []),
      ...(link ? [{ key: `link-${index}`, ...link }] : []),
    ];
  });
}
