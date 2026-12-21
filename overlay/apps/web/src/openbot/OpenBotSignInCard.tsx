import { T, useGT, Var } from "gt-react";
import { ArrowLeft, Bot, Loader2, RefreshCw } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import type { OpenBotBridge, OpenBotSnapshot } from "./openbot-api.types";

const ONE_TIME_CODE_LENGTH = 8;
const INSTALL_COMMAND = "node scripts/install-openbot-proxy-agent.mjs";

function cleanCode(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, ONE_TIME_CODE_LENGTH);
}

function formatCode(value: string): string {
  const compact = cleanCode(value);
  return compact.length > 4 ? `${compact.slice(0, 4)}-${compact.slice(4)}` : compact;
}

interface OpenBotSignInCardProps {
  readonly bridge: OpenBotBridge | null;
  readonly snapshot: OpenBotSnapshot;
}

export function OpenBotSignInCard({ bridge, snapshot }: OpenBotSignInCardProps) {
  const gt = useGT();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"send" | "verify" | "resend" | "retry" | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const login = snapshot.login;
  const resendAt = login.status === "code_sent" ? login.resendAvailableAt : 0;
  const resendSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000));

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- updates the resend cooldown timer once per second
  useEffect(() => {
    if (resendAt <= Date.now()) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= resendAt) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendAt]);

  const remoteError =
    login.status === "error"
      ? login.issue.message
      : login.status === "code_sent" && login.issue
        ? login.issue.message
        : null;
  const displayedError = localError ?? remoteError;

  const submitEmail = async (event: FormEvent) => {
    event.preventDefault();
    if (!bridge || busy) return;
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setLocalError(gt`Enter a valid email address.`);
      return;
    }
    setLocalError(null);
    setBusy("send");
    try {
      await bridge.requestEmailCode(trimmed);
      setCode("");
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : gt`Could not send sign-in code.`);
    } finally {
      setBusy(null);
    }
  };

  const submitCode = async (rawValue = code) => {
    if (!bridge || busy || login.status !== "code_sent") return;
    const compact = cleanCode(rawValue);
    if (compact.length !== ONE_TIME_CODE_LENGTH) {
      setLocalError(gt`Enter all 8 characters from your email.`);
      return;
    }
    setLocalError(null);
    setBusy("verify");
    try {
      await bridge.verifyEmailCode(login.challengeId, formatCode(compact));
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : gt`Could not verify the code.`);
    } finally {
      setBusy(null);
    }
  };

  const resend = async () => {
    if (!bridge || busy || login.status !== "code_sent" || resendSeconds > 0) return;
    setLocalError(null);
    setBusy("resend");
    try {
      await bridge.requestEmailCode(login.email);
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : gt`Could not resend the code.`);
    } finally {
      setBusy(null);
    }
  };

  const reset = async () => {
    if (!bridge || busy) return;
    setLocalError(null);
    setCode("");
    await bridge.resetSignIn();
  };

  const retryProxy = async () => {
    if (!bridge || busy) return;
    setLocalError(null);
    setBusy("retry");
    try {
      await bridge.retry();
    } finally {
      setBusy(null);
    }
  };

  if (snapshot.status === "proxy_offline") {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-xl border border-warning/30 bg-card p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-warning/15 text-warning">
              <Bot className="size-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                <T>OpenBot connector offline</T>
              </h2>
              <p className="text-xs text-muted-foreground">
                <T>Run this once in the t3-openbot folder. After that it starts by itself.</T>
              </p>
            </div>
          </div>
          <p className="mb-4 rounded-md border border-border bg-muted/50 px-3 py-2 font-mono text-xs text-foreground">
            {INSTALL_COMMAND}
          </p>
          <Button
            type="button"
            className="w-full"
            disabled={busy === "retry"}
            onClick={() => void retryProxy()}
          >
            {busy === "retry" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <RefreshCw className="size-4" />
            )}
            <T>Try again</T>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-5 flex flex-col items-center text-center">
          <div className="mb-3 flex size-12 items-center justify-center rounded-xl border border-border bg-secondary text-foreground">
            <Bot className="size-6" />
          </div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            {login.status === "code_sent" ? gt`Check your inbox` : gt`Sign in to OpenBot`}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {login.status === "code_sent" ? (
              <T>
                Enter the 8-character code sent to{" "}
                <span className="font-medium text-foreground">
                  <Var>{login.email}</Var>
                </span>
                .
              </T>
            ) : (
              gt`Use your OpenBot email to connect your agents inside T3 Code.`
            )}
          </p>
        </div>

        {displayedError ? (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {displayedError}
          </div>
        ) : null}

        {login.status === "code_sent" ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submitCode();
            }}
          >
            <Input
              autoFocus
              type="text"
              inputMode="text"
              autoComplete="one-time-code"
              spellCheck={false}
              placeholder={formatCode("ABCD1234")}
              size="lg"
              value={formatCode(code)}
              disabled={busy === "verify"}
              onChange={(event) => {
                const next = cleanCode(event.target.value);
                setCode(next);
                setLocalError(null);
              }}
            />
            <Button
              type="submit"
              className="h-10 w-full"
              disabled={!bridge || busy !== null || cleanCode(code).length !== ONE_TIME_CODE_LENGTH}
            >
              {busy === "verify" ? <Loader2 className="size-4 animate-spin" /> : null}
              {busy === "verify" ? gt`Verifying…` : gt`Verify & connect`}
            </Button>
            <div className="mt-1 flex items-center justify-between text-xs">
              <button
                type="button"
                className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
                disabled={busy !== null}
                onClick={() => void reset()}
              >
                <ArrowLeft className="size-3.5" />
                <T>Change email</T>
              </button>
              <button
                type="button"
                className="text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
                disabled={busy !== null || resendSeconds > 0}
                onClick={() => void resend()}
              >
                {busy === "resend"
                  ? gt`Sending…`
                  : resendSeconds > 0
                    ? gt`Resend in ${{ resendSeconds }}s`
                    : gt`Resend code`}
              </button>
            </div>
          </form>
        ) : (
          <form className="flex flex-col gap-3" onSubmit={(event) => void submitEmail(event)}>
            <Input
              autoFocus
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={gt`you@example.com`}
              value={email}
              disabled={busy === "send" || login.status === "loading"}
              className="h-10"
              onChange={(event) => {
                setEmail(event.target.value);
                setLocalError(null);
              }}
            />
            <Button
              type="submit"
              className="h-10 w-full"
              disabled={!bridge || busy !== null || login.status === "loading"}
            >
              {busy === "send" || login.status === "loading" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : null}
              {busy === "send"
                ? gt`Sending code…`
                : login.status === "loading"
                  ? gt`Loading…`
                  : gt`Send sign-in code`}
            </Button>
          </form>
        )}

        <p className="mt-4 text-center text-2xs text-muted-foreground">
          <T>Connects through this Mac only</T>
        </p>
      </div>
    </div>
  );
}
