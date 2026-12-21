import { useGT } from "gt-react";
import { useState } from "react";

import ChatMarkdown from "../components/ChatMarkdown";
import { Button } from "../components/ui/button";
import { CheckboxMark } from "../components/ui/checkbox";
import { Input } from "../components/ui/input";
import { Spinner } from "../components/ui/spinner";
import { cn } from "../lib/utils";
import type { OpenBotPendingPrompt } from "./openbot-api.types";

/** Same drawing as the option radio in T3 Code's own question panel. */
function OptionRadio({ checked }: { readonly checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-flex size-4.5 shrink-0 items-center justify-center rounded-full border border-foreground/55 bg-background not-dark:bg-clip-padding sm:size-4 dark:bg-input/32",
        checked ? "shadow-none" : "shadow-xs/5",
      )}
    >
      {checked ? (
        <span className="absolute -inset-px flex items-center justify-center rounded-full bg-primary before:size-2 before:rounded-full before:bg-primary-foreground sm:before:size-1.5" />
      ) : null}
    </span>
  );
}

export function OpenBotQuestionCard({
  prompt,
  onAnswer,
}: {
  readonly prompt: OpenBotPendingPrompt;
  /** Resolves to false when the answer did not reach the server. */
  readonly onAnswer: (answers: Record<string, string[]>) => Promise<boolean>;
}) {
  const gt = useGT();
  const [selected, setSelected] = useState<Readonly<Record<string, readonly string[]>>>({});
  const [custom, setCustom] = useState<Readonly<Record<string, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);

  const answers: Record<string, string[]> = {};
  for (const question of prompt.questions) {
    const own = custom[question.id]?.trim();
    const picked = selected[question.id] ?? [];
    answers[question.id] = own ? (question.multiSelect ? [...picked, own] : [own]) : [...picked];
  }
  const complete = prompt.questions.every((question) => (answers[question.id] ?? []).length > 0);

  const pick = (questionId: string, label: string, multiSelect: boolean) => {
    setSelected((current) => {
      const picked = current[questionId] ?? [];
      const next = !multiSelect
        ? [label]
        : picked.includes(label)
          ? picked.filter((entry) => entry !== label)
          : [...picked, label];
      return { ...current, [questionId]: next };
    });
    // One answer per single-choice question: picking an option drops the typed one.
    if (!multiSelect) setCustom((current) => ({ ...current, [questionId]: "" }));
  };

  const submit = async () => {
    if (!complete || submitting) return;
    setSubmitting(true);
    setFailed(false);
    const sent = await onAnswer(answers).catch(() => false);
    setSubmitting(false);
    setFailed(!sent);
  };

  return (
    <form
      className="mb-4 flex flex-col gap-4 rounded-2xl border border-border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {prompt.questions.map((question) => {
        const picked = selected[question.id] ?? [];
        const typed = (custom[question.id] ?? "").trim().length > 0;
        const multiSelect = question.multiSelect === true;
        const hasOptions = (question.options?.length ?? 0) > 0;
        return (
          <div key={question.id} className="flex flex-col gap-1.5">
            {question.header ? (
              <span className="text-sm text-muted-foreground">{question.header}</span>
            ) : null}
            <ChatMarkdown text={question.question} cwd={undefined} lineBreaks />
            {hasOptions ? (
              <div role="group" aria-label={question.question} className="-ms-1.5">
                {question.options?.map((option) => {
                  const checked = picked.includes(option.label) && (multiSelect || !typed);
                  return (
                    <button
                      key={option.label}
                      type="button"
                      aria-pressed={checked}
                      disabled={submitting}
                      onClick={() => pick(question.id, option.label, multiSelect)}
                      className={cn(
                        "flex w-full cursor-pointer items-start gap-2.5 rounded-md px-1.5 py-1.5 text-left outline-none transition-colors duration-150 focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-50",
                        checked ? "text-foreground" : "text-foreground/70 hover:bg-muted/30",
                      )}
                    >
                      <span className="pointer-events-none flex h-5 shrink-0 items-center">
                        {multiSelect ? (
                          <CheckboxMark checked={checked} variant="contrast" />
                        ) : (
                          <OptionRadio checked={checked} />
                        )}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-sm font-medium">{option.label}</span>
                        {option.description && option.description !== option.label ? (
                          <span className="text-2xs text-secondary-label">
                            {option.description}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}
            <Input
              value={custom[question.id] ?? ""}
              disabled={submitting}
              placeholder={hasOptions ? gt`Or type your own answer` : gt`Type your answer`}
              aria-label={question.question}
              onChange={(event) =>
                setCustom((current) => ({ ...current, [question.id]: event.target.value }))
              }
            />
          </div>
        );
      })}
      <div className="flex items-center justify-end gap-3">
        {failed ? (
          <span role="alert" className="text-sm text-destructive">
            {gt`The answer was not sent. Try again.`}
          </span>
        ) : null}
        <Button type="submit" size="sm" disabled={!complete || submitting}>
          {submitting ? <Spinner size="sm" /> : null}
          {gt`Submit answer`}
        </Button>
      </div>
    </form>
  );
}
