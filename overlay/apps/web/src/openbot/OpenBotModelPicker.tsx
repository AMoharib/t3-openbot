import { ProviderDriverKind } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";

import { ComposerControl } from "../components/chat/ComposerControl";
import { ProviderInstanceIcon } from "../components/chat/ProviderInstanceIcon";
import {
  Menu,
  MenuGroup,
  MenuGroupLabel,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSearchInput,
  MenuSeparator,
  MenuTrigger,
} from "../components/ui/menu";
import { toastManager } from "../components/ui/toast";
import type { OpenBotAgentSummary, OpenBotBridge, OpenBotModelOption } from "./openbot-api.types";

const SEARCH_FROM_MODELS = 8;

const PROVIDER_LABELS: Readonly<Record<string, string>> = {
  claude: "Claude",
  codex: "Codex",
  antigravity: "Antigravity",
  cursor: "Cursor",
  grok: "Grok",
  opencode: "OpenCode",
  copilot: "Copilot",
  openrouter: "OpenRouter",
  deepseek: "DeepSeek",
};

function providerLabel(provider: string): string {
  return PROVIDER_LABELS[provider] ?? `${provider.slice(0, 1).toUpperCase()}${provider.slice(1)}`;
}

function ProviderIcon({ provider }: { readonly provider: string }) {
  return (
    <ProviderInstanceIcon
      driverKind={ProviderDriverKind.make(provider === "claude" ? "claudeAgent" : provider)}
      displayName={providerLabel(provider)}
      className="size-4"
      iconClassName="size-4"
    />
  );
}

const modelKey = (model: { readonly provider: string; readonly id: string }) =>
  `${model.provider}\u0000${model.id}`;

export function OpenBotModelPicker({
  agent,
  models,
  bridge,
}: {
  readonly agent: OpenBotAgentSummary;
  readonly models: readonly OpenBotModelOption[];
  readonly bridge: OpenBotBridge | null;
}) {
  const gt = useGT();
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");

  const current = models.find(
    (model) => model.id === agent.model && model.provider === agent.provider,
  );
  const efforts = current?.supportedReasoningEfforts ?? [];
  const needle = query.trim().toLowerCase();
  const groups = new Map<string, OpenBotModelOption[]>();
  for (const model of models) {
    const label = providerLabel(model.provider);
    if (needle && !`${label} ${model.name} ${model.id}`.toLowerCase().includes(needle)) continue;
    groups.set(model.provider, [...(groups.get(model.provider) ?? []), model]);
  }

  const save = async (model: OpenBotModelOption, effort: string) => {
    if (!bridge) return;
    setSaving(true);
    try {
      await bridge.setAgentModel(agent.id, model.provider, model.id, effort);
    } catch (error) {
      toastManager.add({
        type: "error",
        title: gt`Could not change the model`,
        ...(error instanceof Error ? { description: error.message } : {}),
      });
    }
    setSaving(false);
  };

  const label = current?.name ?? (agent.model || gt`Select model`);

  return (
    <Menu onOpenChange={(open) => (open ? setQuery("") : undefined)}>
      <MenuTrigger
        render={
          <ComposerControl
            className="group/model-trigger min-w-0 max-w-72 shrink"
            disabled={saving || models.length === 0}
            aria-label={gt`Model: ${{ label }}`}
          />
        }
      >
        {agent.provider ? <ProviderIcon provider={agent.provider} /> : null}
        <span data-composer-control-label className="min-w-0 truncate">
          {label}
        </span>
        {agent.reasoningEffort ? (
          <span
            data-composer-control-label
            className="-ms-0.5 shrink-0 text-muted-foreground capitalize"
          >
            {agent.reasoningEffort}
          </span>
        ) : null}
        <ChevronDownIcon data-composer-control-chevron className="size-3!" />
      </MenuTrigger>
      <MenuPopup align="end" side="top" className="w-72">
        {models.length > SEARCH_FROM_MODELS ? (
          <MenuSearchInput
            value={query}
            placeholder={gt`Search models`}
            aria-label={gt`Search models`}
            onChange={(event) => setQuery(event.target.value)}
          />
        ) : null}
        {current && efforts.length > 1 && !needle ? (
          <>
            <MenuRadioGroup
              value={agent.reasoningEffort}
              onValueChange={(effort: string) => void save(current, effort)}
            >
              <MenuGroup>
                <MenuGroupLabel>{gt`Reasoning`}</MenuGroupLabel>
                {efforts.map((effort) => (
                  <MenuRadioItem key={effort} value={effort} closeOnClick>
                    {effort.charAt(0).toUpperCase() + effort.slice(1)}
                  </MenuRadioItem>
                ))}
              </MenuGroup>
            </MenuRadioGroup>
            <MenuSeparator />
          </>
        ) : null}
        <MenuRadioGroup
          value={modelKey({ provider: agent.provider, id: agent.model })}
          onValueChange={(key: string) => {
            const model = models.find((candidate) => modelKey(candidate) === key);
            if (!model) return;
            // Keep the chosen effort when the new model has it too.
            void save(
              model,
              model.supportedReasoningEfforts.includes(agent.reasoningEffort)
                ? agent.reasoningEffort
                : model.defaultReasoningEffort,
            );
          }}
        >
          {[...groups].map(([provider, options]) => (
            <MenuGroup key={provider}>
              <MenuGroupLabel>{providerLabel(provider)}</MenuGroupLabel>
              {options.map((model) => (
                <MenuRadioItem key={modelKey(model)} value={modelKey(model)} closeOnClick>
                  <span className="flex min-w-0 items-center gap-2">
                    <ProviderIcon provider={provider} />
                    <span className="truncate">{model.name}</span>
                  </span>
                </MenuRadioItem>
              ))}
            </MenuGroup>
          ))}
        </MenuRadioGroup>
        {groups.size === 0 ? (
          <p className="px-2 py-3 text-center text-sm text-muted-foreground">
            {gt`No matching models`}
          </p>
        ) : null}
      </MenuPopup>
    </Menu>
  );
}
