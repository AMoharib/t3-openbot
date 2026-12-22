import { useGT } from "gt-react";
import { PaperclipIcon, XIcon } from "lucide-react";
import {
  type ClipboardEvent,
  type KeyboardEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { composerSuggestionOptionId } from "../components/chat/ComposerCommandMenu";
import { composerMainSurfaceClassName, ComposerSurface } from "../components/chat/ComposerSurface";
import { Button } from "../components/ui/button";
import { SharedTooltipTrigger } from "../components/ui/shared-tooltip";
import { Spinner } from "../components/ui/spinner";
import { toastManager } from "../components/ui/toast";
import { cn } from "../lib/utils";
import { OpenBotModelPicker } from "./OpenBotModelPicker";
import { OpenBotThreadMenu, type ThreadMenuItem, useThreadMenuItems } from "./OpenBotThreadMenu";
import {
  linkThreadMentions,
  mentionLabel,
  mentionTrigger,
  type ThreadMentions,
} from "./threadMentions";
import type { OpenBotAgentSummary, OpenBotBridge, OpenBotModelOption } from "./openbot-api.types";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"];
const MAX_IMAGES = 10;

/** Unsent text per conversation, so switching agents does not lose it. */
const drafts = new Map<string, string>();
/** The threads mentioned in each conversation, kept with its draft. */
const draftMentions = new Map<string, ThreadMentions>();

interface DraftImage {
  readonly key: string;
  readonly name: string;
  readonly previewUrl: string;
  /** Null while the upload is running. */
  readonly attachmentId: string | null;
}

interface OpenBotComposerProps {
  readonly bridge: OpenBotBridge | null;
  readonly conversationKey: string;
  readonly mode: "agent" | "channel";
  readonly agent: OpenBotAgentSummary | null;
  readonly models: readonly OpenBotModelOption[];
  readonly placeholder: string;
  readonly takesImages: boolean;
  readonly sending: boolean;
  /** The agent is answering and can be stopped. */
  readonly running: boolean;
  readonly onSend: () => void;
}

export function OpenBotComposer(props: OpenBotComposerProps) {
  const { bridge, conversationKey, sending, running } = props;
  const gt = useGT();
  const [text, setTextState] = useState(() => drafts.get(conversationKey) ?? "");
  const [images, setImages] = useState<readonly DraftImage[]>([]);
  const [stopping, setStopping] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [caret, setCaret] = useState(0);
  /** Where the `@` starts whose menu was closed with Escape or a click outside. */
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const listId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const nextCaretRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imagesRef = useRef(images);
  const mountedRef = useRef(true);
  const nextImageKey = useRef(0);

  const updateImages = (change: (current: readonly DraftImage[]) => readonly DraftImage[]) => {
    imagesRef.current = change(imagesRef.current);
    setImages(imagesRef.current);
  };
  const setText = (value: string) => {
    if (value) drafts.set(conversationKey, value);
    else drafts.delete(conversationKey);
    setTextState(value);
  };

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- discards unsent uploads and their preview URLs with the composer
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      for (const image of imagesRef.current) {
        URL.revokeObjectURL(image.previewUrl);
        if (image.attachmentId) bridge?.discardImage(image.attachmentId);
      }
      imagesRef.current = [];
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the ref is read at unmount on purpose, to get the latest images
  }, [bridge]);

  const trigger = mentionTrigger(text, caret);
  const menuItems = useThreadMenuItems(
    trigger && trigger.start !== dismissedAt ? trigger.query : null,
  );
  const menuOpen = menuItems.length > 0;
  const activeItem = menuItems.find((item) => item.id === highlightedId) ?? menuItems[0] ?? null;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- puts the DOM caret after a mention once React has written the new text
  useLayoutEffect(() => {
    if (nextCaretRef.current === null) return;
    textareaRef.current?.setSelectionRange(nextCaretRef.current, nextCaretRef.current);
    nextCaretRef.current = null;
  });

  const mentionThread = (item: ThreadMenuItem) => {
    if (!trigger) return;
    const mentions = draftMentions.get(conversationKey) ?? new Map();
    const label = mentionLabel(item.label, item.thread, mentions);
    draftMentions.set(conversationKey, new Map(mentions).set(label, item.thread));
    const before = `${text.slice(0, trigger.start)}@${label} `;
    nextCaretRef.current = before.length;
    setCaret(before.length);
    setHighlightedId(null);
    setText(before + text.slice(caret).replace(/^ /, ""));
    textareaRef.current?.focus();
  };

  const uploading = images.some((image) => image.attachmentId === null);
  const hasContent = text.trim().length > 0 || images.length > 0;

  const addImages = (files: readonly File[]) => {
    if (!bridge || !props.takesImages) return;
    const accepted = files.filter((file) => IMAGE_TYPES.includes(file.type));
    if (accepted.length < files.length) {
      toastManager.add({ type: "warning", title: gt`OpenBot chats take images only` });
    }
    const room = Math.max(0, MAX_IMAGES - imagesRef.current.length);
    for (const file of accepted.slice(0, room)) {
      const image: DraftImage = {
        key: `image-${(nextImageKey.current += 1)}`,
        name: file.name,
        previewUrl: URL.createObjectURL(file),
        attachmentId: null,
      };
      updateImages((current) => [...current, image]);
      void bridge.uploadImage(file).then(
        (attachmentId) => {
          // Removed, or the conversation changed, while it was uploading.
          if (!imagesRef.current.some((entry) => entry.key === image.key)) {
            bridge.discardImage(attachmentId);
            return;
          }
          updateImages((current) =>
            current.map((entry) => (entry.key === image.key ? { ...entry, attachmentId } : entry)),
          );
        },
        (error: unknown) => {
          if (!mountedRef.current) return;
          URL.revokeObjectURL(image.previewUrl);
          updateImages((current) => current.filter((entry) => entry.key !== image.key));
          toastManager.add({
            type: "error",
            title: gt`Could not attach ${{ name: file.name }}`,
            ...(error instanceof Error ? { description: error.message } : {}),
          });
        },
      );
    }
  };

  const removeImage = (image: DraftImage) => {
    updateImages((current) => current.filter((entry) => entry.key !== image.key));
    URL.revokeObjectURL(image.previewUrl);
    if (image.attachmentId) bridge?.discardImage(image.attachmentId);
  };

  const send = async () => {
    if (!bridge || sending || uploading || !hasContent) return;
    const sentText = text;
    const sentImages = images;
    const message = linkThreadMentions(
      sentText.trim(),
      draftMentions.get(conversationKey) ?? new Map(),
    );
    const ids = sentImages.flatMap((image) => image.attachmentId ?? []);
    setText("");
    updateImages(() => []);
    props.onSend();
    const sent =
      props.mode === "channel"
        ? await bridge.sendChannelMessage(message, ids)
        : await bridge.sendMessage(message, ids);
    if (sent) {
      for (const image of sentImages) URL.revokeObjectURL(image.previewUrl);
      if (!drafts.has(conversationKey)) draftMentions.delete(conversationKey);
      return;
    }
    // Not sent: put everything back, unless something new was typed meanwhile.
    if (!drafts.has(conversationKey)) {
      drafts.set(conversationKey, sentText);
      if (mountedRef.current) setTextState(sentText);
    }
    if (mountedRef.current) updateImages((current) => [...sentImages, ...current]);
  };

  const stop = async () => {
    if (!bridge || stopping) return;
    setStopping(true);
    try {
      await bridge.stopTurn();
    } catch (error) {
      toastManager.add({
        type: "error",
        title: gt`Could not stop the agent`,
        ...(error instanceof Error ? { description: error.message } : {}),
      });
    }
    setStopping(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (menuOpen && activeItem && !event.nativeEvent.isComposing) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        const index = menuItems.indexOf(activeItem) + step + menuItems.length;
        setHighlightedId(menuItems[index % menuItems.length]!.id);
        return;
      }
      if ((event.key === "Enter" && !event.shiftKey) || event.key === "Tab") {
        event.preventDefault();
        mentionThread(activeItem);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setDismissedAt(trigger?.start ?? null);
        return;
      }
    }
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void send();
  };

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = [...event.clipboardData.files];
    if (files.length === 0 || !props.takesImages) return;
    event.preventDefault();
    addImages(files);
  };

  return (
    <ComposerSurface.Shell>
      {menuOpen ? (
        <OpenBotThreadMenu
          listId={listId}
          formRef={formRef}
          items={menuItems}
          activeId={activeItem?.id ?? null}
          onActiveChange={setHighlightedId}
          onSelect={mentionThread}
          onDismiss={() => setDismissedAt(trigger?.start ?? null)}
        />
      ) : null}
      <ComposerSurface.Host>
        <form
          ref={formRef}
          data-chat-composer-form="true"
          onSubmit={(event) => event.preventDefault()}
        >
          <div
            data-chat-composer-main-surface="true"
            className={composerMainSurfaceClassName(cn(dragging && "bg-primary/5"))}
            onDragOver={(event) => {
              if (!props.takesImages || !event.dataTransfer.types.includes("Files")) return;
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              setDragging(false);
              if (!props.takesImages || event.dataTransfer.files.length === 0) return;
              event.preventDefault();
              addImages([...event.dataTransfer.files]);
            }}
          >
            <div className="relative px-4 pt-3.5 pb-2 sm:pt-4">
              {images.length > 0 ? (
                <div className="mb-3 flex flex-wrap gap-2">
                  {images.map((image) => (
                    <div
                      key={image.key}
                      className="relative h-16 w-16 overflow-hidden rounded-lg border border-border/80 bg-background"
                    >
                      <img
                        src={image.previewUrl}
                        alt={image.name}
                        className={cn(
                          "size-full object-cover",
                          !image.attachmentId && "opacity-50",
                        )}
                      />
                      {image.attachmentId ? null : (
                        <span className="absolute inset-0 flex items-center justify-center">
                          <Spinner size="sm" />
                        </span>
                      )}
                      <Button
                        type="button"
                        variant="overlay"
                        size="icon-xs"
                        className="absolute top-1 right-1"
                        aria-label={gt`Remove ${{ name: image.name }}`}
                        onClick={() => removeImage(image)}
                      >
                        <XIcon />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : null}
              <textarea
                ref={textareaRef}
                rows={2}
                autoFocus
                aria-autocomplete="list"
                aria-controls={menuOpen ? listId : undefined}
                aria-activedescendant={
                  menuOpen && activeItem
                    ? composerSuggestionOptionId(listId, activeItem.id)
                    : undefined
                }
                value={text}
                placeholder={props.placeholder}
                aria-label={props.placeholder}
                onChange={(event) => {
                  setText(event.target.value);
                  setCaret(event.target.selectionStart);
                  // A dismissed `@` that was deleted can be typed again.
                  if (dismissedAt !== null && event.target.value[dismissedAt] !== "@") {
                    setDismissedAt(null);
                  }
                }}
                onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
                onKeyDown={onKeyDown}
                onPaste={onPaste}
                className="field-sizing-content block max-h-50 min-h-17.5 w-full resize-none bg-transparent text-base leading-relaxed text-foreground outline-none placeholder:text-placeholder sm:text-sm"
              />
            </div>
            <div
              data-chat-composer-footer="true"
              className="flex min-w-0 flex-nowrap items-center gap-2 px-2 pb-2"
            >
              {props.takesImages ? (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    hidden
                    accept={IMAGE_TYPES.join(",")}
                    onChange={(event) => {
                      addImages([...(event.target.files ?? [])]);
                      event.target.value = "";
                    }}
                  />
                  <SharedTooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onPointerDown={(event) => event.preventDefault()}
                        onClick={() => fileInputRef.current?.click()}
                        aria-label={gt`Attach images`}
                      />
                    }
                    label={gt`Attach images`}
                  >
                    <PaperclipIcon className="translate-y-px" />
                  </SharedTooltipTrigger>
                </>
              ) : null}
              <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
                {props.agent ? (
                  <OpenBotModelPicker agent={props.agent} models={props.models} bridge={bridge} />
                ) : null}
                {running && !hasContent ? (
                  <SharedTooltipTrigger
                    render={
                      <button
                        type="button"
                        disabled={stopping}
                        onClick={() => void stop()}
                        aria-label={stopping ? gt`Stopping` : gt`Stop generation`}
                        className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-destructive/90 text-white shadow-xs shadow-destructive/24 inset-shadow-control-highlight transition-colors duration-150 hover:bg-destructive active:inset-shadow-control-pressed active:shadow-none disabled:cursor-default disabled:opacity-64 disabled:hover:bg-destructive/90 [&_svg]:pointer-events-none"
                      />
                    }
                    label={stopping ? gt`Stopping…` : gt`Interrupt`}
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 12 12"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <rect x="2" y="2" width="8" height="8" rx="1.5" />
                    </svg>
                  </SharedTooltipTrigger>
                ) : (
                  <button
                    type="button"
                    disabled={!bridge || sending || uploading || !hasContent}
                    aria-label={gt`Send message`}
                    aria-busy={sending || undefined}
                    onClick={() => void send()}
                    className="relative isolate flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-message-action text-message-action-foreground shadow-xs transition-all duration-150 enabled:cursor-pointer enabled:shadow-message-action/24 enabled:inset-shadow-control-highlight hover:scale-105 hover:bg-message-action-hover active:inset-shadow-control-pressed active:shadow-none disabled:pointer-events-none disabled:bg-foreground/12 disabled:text-muted-foreground disabled:shadow-none disabled:hover:scale-100 sm:h-8 sm:w-8 [&_svg]:pointer-events-none"
                  >
                    {sending ? (
                      <Spinner size="sm" aria-hidden="true" />
                    ) : (
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 14 14"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M7 11.5V2.5M7 2.5L3 6.5M7 2.5L11 6.5"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </form>
      </ComposerSurface.Host>
    </ComposerSurface.Shell>
  );
}
