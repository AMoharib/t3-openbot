export type OpenBotConnectionStatus =
  | "loading"
  | "signed_out"
  | "proxy_offline"
  | "listing"
  | "connecting"
  | "ready"
  | "empty"
  | "failed";

export interface OpenBotHostSummary {
  readonly hostId: string;
  readonly name: string;
  readonly hosted?: boolean;
  readonly role: "owner" | "admin" | "member";
}

export interface OpenBotFolderSummary {
  readonly id: string;
  readonly name: string;
  readonly depth: number;
}

export interface OpenBotModelOption {
  readonly id: string;
  readonly name: string;
  readonly provider: string;
  readonly defaultReasoningEffort: string;
  readonly supportedReasoningEfforts: readonly string[];
}

export interface OpenBotAgentSummary {
  readonly id: string;
  readonly name: string;
  readonly title?: string | null;
  readonly provider: string;
  readonly model: string;
  readonly reasoningEffort: string;
  readonly status: "idle" | "working" | "failed";
  readonly preview: string;
  readonly updatedAt: string | null;
  readonly unreadCount: number;
  readonly pinned: boolean;
  readonly folderId: string | null;
  readonly avatarUrl: string | null;
  readonly avatarSeed: string | null;
  readonly color: string | null;
  readonly colorHex: string;
  readonly pendingPromptCount: number;
}

export interface OpenBotChannelSummary {
  readonly id: string;
  readonly name: string;
  readonly preview: string;
  readonly updatedAt: string | null;
  readonly unreadCount: number;
  readonly activeTasks: number;
  readonly pinned: boolean;
  readonly folderId: string | null;
}

export interface OpenBotRoutineMeta {
  readonly routineId: string;
  readonly runId: string;
  readonly name: string;
  readonly scheduledFor: string;
}

export interface OpenBotTraceStep {
  readonly id: string;
  readonly kind: "reasoning" | "tool" | "message";
  readonly text?: string;
  readonly command?: string;
  readonly error?: string;
  readonly failed?: boolean;
}

export interface OpenBotMessageTraceSummary {
  readonly startedAt: string;
  readonly endedAt: string | null;
  readonly steps: readonly OpenBotTraceStep[];
}

export interface OpenBotAttachment {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly mimeType: string;
  readonly kind: "image" | "file";
  /** Object URL once `loadAttachment` has fetched the bytes. */
  readonly url: string | null;
  readonly width?: number;
  readonly height?: number;
}

export interface OpenBotThreadSummary {
  readonly id: string;
  readonly title: string;
  readonly working: boolean;
}

export interface OpenBotChatMessage {
  readonly id: string;
  readonly author: "user" | "assistant" | "agent" | "system";
  readonly authorName?: string;
  readonly source?: "user" | "assistant" | "agent" | "system" | "routine";
  readonly itemType?: string;
  readonly routine?: OpenBotRoutineMeta;
  readonly trace?: OpenBotMessageTraceSummary;
  readonly attachments?: readonly OpenBotAttachment[];
  readonly authorAgentId?: string;
  readonly text: string;
  readonly createdAt: string;
  readonly status: "streaming" | "completed" | "failed" | "interrupted";
}

export interface OpenBotActiveChat {
  readonly agentId: string;
  readonly taskId: string | null;
  readonly draftThread: boolean;
  /** Null when the server has no thread support. */
  readonly threads: readonly OpenBotThreadSummary[] | null;
  readonly takesImages: boolean;
  readonly threadId: string | null;
  readonly status: "loading" | "ready" | "failed";
  readonly messages: readonly OpenBotChatMessage[];
  readonly routineRunErrors: Readonly<Record<string, string>>;
  readonly activeTurnId: string | null;
  readonly sending: boolean;
  readonly error: string | null;
}

export interface OpenBotActiveChannel {
  readonly channelId: string;
  readonly status: "loading" | "ready" | "failed";
  readonly messages: readonly OpenBotChatMessage[];
  readonly sending: boolean;
  readonly error: string | null;
}

export interface OpenBotPromptOption {
  readonly label: string;
  readonly description?: string;
}

export interface OpenBotPromptQuestion {
  readonly id: string;
  readonly header?: string;
  readonly question: string;
  readonly options?: readonly OpenBotPromptOption[];
  readonly multiSelect?: boolean;
}

export interface OpenBotPendingPrompt {
  readonly requestId: string | number;
  readonly agentId: string;
  readonly threadId: string;
  readonly questions: readonly OpenBotPromptQuestion[];
}

export type OpenBotActiveView =
  | { readonly kind: "sign-in" }
  | { readonly kind: "connecting" }
  | { readonly kind: "home" }
  | { readonly kind: "agent"; readonly agentId: string; readonly taskId: string | null }
  | { readonly kind: "channel"; readonly channelId: string }
  | { readonly kind: "agent-settings"; readonly agentId: string }
  | { readonly kind: "new-agent" }
  | { readonly kind: "new-channel" }
  | { readonly kind: "settings" };

export interface OpenBotLoginIssue {
  readonly code: string;
  readonly message: string;
  readonly suggestion?: string;
  readonly retryAfterSeconds?: number;
}

export type OpenBotLoginState =
  | { readonly status: "loading" | "signed_out" }
  | { readonly status: "error"; readonly issue: OpenBotLoginIssue }
  | {
      readonly status: "code_sent";
      readonly challengeId: string;
      readonly email: string;
      readonly expiresAt: number;
      readonly resendAvailableAt: number;
      readonly issue?: OpenBotLoginIssue;
    };

export interface OpenBotSnapshot {
  readonly status: OpenBotConnectionStatus;
  readonly error: string | null;
  readonly offline: boolean;
  readonly userEmail: string | null;
  readonly login: OpenBotLoginState;
  readonly hosts: readonly OpenBotHostSummary[];
  readonly activeHostId: string | null;
  readonly activeHostName: string | null;
  readonly folders: readonly OpenBotFolderSummary[];
  readonly agents: readonly OpenBotAgentSummary[];
  readonly channels: readonly OpenBotChannelSummary[];
  readonly models: readonly OpenBotModelOption[];
  readonly activeChat: OpenBotActiveChat | null;
  readonly activeChannel: OpenBotActiveChannel | null;
  readonly pendingPrompts: readonly OpenBotPendingPrompt[];
  readonly totalUnread: number;
  readonly activeView: OpenBotActiveView;
}

export interface OpenBotBridge {
  getSnapshot(): OpenBotSnapshot;
  subscribe(listener: () => void): () => void;
  start(): Promise<void>;
  retry(): Promise<void>;
  requestEmailCode(email: string): Promise<void>;
  verifyEmailCode(challengeId: string, code: string, referralCode?: string): Promise<void>;
  resetSignIn(): Promise<void>;
  selectHost(hostId: string): Promise<void>;
  openAgent(agentId: string, taskId?: string | null): void;
  openChannel(channelId: string): void;
  openAgentSettings(agentId: string): void;
  openNewAgent(): void;
  openSettings(): void;
  openSignIn(): void;
  /** Stops following the open chat, so replies count as unread again. */
  closeConversation(): void;
  newThread(agentId: string): void;
  stopTurn(): Promise<void>;
  /** Both resolve to false when the message was not sent, so the draft can be kept. */
  sendMessage(text: string, attachmentIds: readonly string[]): Promise<boolean>;
  sendChannelMessage(text: string, attachmentIds: readonly string[]): Promise<boolean>;
  uploadImage(file: File): Promise<string>;
  discardImage(attachmentId: string): void;
  loadAttachment(attachmentId: string): Promise<boolean>;
  saveAttachment(attachmentId: string): Promise<void>;
  setAgentModel(
    agentId: string,
    provider: string,
    model: string,
    reasoningEffort?: string,
  ): Promise<void>;
  answerPrompt(requestId: string | number, answers: Record<string, string[]>): Promise<boolean>;
  clearChatError(): void;
  clearChannelError(): void;
  signOut(): Promise<void>;
  dispose(): void;
}

export interface OpenBotAvatarMountOptions {
  readonly bridge: OpenBotBridge;
  readonly agentId: string;
  readonly size?: number;
}

export interface OpenBotMountOptions {
  readonly bridge: OpenBotBridge;
  readonly colorScheme: "light" | "dark";
  readonly onOpenExternal?: (url: string) => void;
  readonly onClose?: () => void;
}

export interface OpenBotMountedView {
  setColorScheme(scheme: "light" | "dark"): void;
  dispose(): void;
}
