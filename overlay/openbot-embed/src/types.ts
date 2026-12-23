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
  readonly takesFiles: boolean;
  readonly threadId: string | null;
  readonly status: "loading" | "ready" | "failed";
  readonly messages: readonly OpenBotChatMessage[];
  readonly routineRunErrors: Readonly<Record<string, string>>;
  readonly activeTurnId: string | null;
  /** The last answer when it failed, so it can be tried again. */
  readonly failedTurnId: string | null;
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

/** What the connected server supports; a screen or action without its flag is not shown. */
export interface OpenBotCapabilities {
  readonly routinesOnce: boolean;
  readonly skills: boolean;
  readonly files: boolean;
  readonly channelFiles: boolean;
  readonly pins: boolean;
  readonly search: boolean;
  readonly workflows: boolean;
  readonly workflowPause: boolean;
  readonly calendar: boolean;
  readonly dictation: boolean;
  readonly retry: boolean;
  readonly threads: boolean;
  readonly threadBranches: boolean;
  readonly channels: boolean;
}

/** Counts up whenever the server reports a change, so an open screen knows to read again. */
export type OpenBotChangeTopic =
  | "routines"
  | "memories"
  | "skills"
  | "files"
  | "browser"
  | "queue"
  | "pins"
  | "workflows";

export interface OpenBotOwner {
  readonly kind: "agent" | "channel";
  readonly id: string;
}

export type OpenBotSchedule =
  | { readonly kind: "hourly"; readonly minute: number }
  | { readonly kind: "daily"; readonly time: string }
  | { readonly kind: "weekdays"; readonly time: string }
  | { readonly kind: "weekly"; readonly weekday: number; readonly time: string }
  | { readonly kind: "monthly"; readonly day: number; readonly time: string }
  | { readonly kind: "once"; readonly date: string; readonly time: string }
  | { readonly kind: "custom"; readonly expression: string }
  | {
      readonly kind: "interval";
      readonly amount: number;
      readonly unit: string;
      readonly anchorAt: string;
    }
  | { readonly kind: "advanced" };

export interface OpenBotRoutine {
  readonly id: string;
  readonly name: string;
  readonly instruction: string;
  readonly active: boolean;
  readonly schedule: OpenBotSchedule;
  readonly nextRunAt: string | null;
}

export interface OpenBotRoutineDraft {
  readonly name: string;
  readonly instruction: string;
  /** Left out when an edit keeps the schedule. */
  readonly schedule?: OpenBotSchedule;
}

export interface OpenBotRoutineRun {
  readonly id: string;
  readonly status: string;
  readonly scheduledFor: string;
  readonly error: string | null;
}

export interface OpenBotMemory {
  readonly id: string;
  readonly text: string;
  /** Written by the bot itself. */
  readonly automatic: boolean;
  readonly updatedAt: string;
}

export interface OpenBotSkill {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly enabled: boolean;
  readonly problem: string | null;
}

export interface OpenBotStoredFile extends OpenBotAttachment {
  readonly createdAt: string;
  readonly fromUser: boolean;
  readonly deletable: boolean;
}

export interface OpenBotBrowserTab {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly loading: boolean;
}

export interface OpenBotQueuedMessage {
  readonly id: string;
  readonly text: string;
  readonly attachments: number;
  /** The bot or routine that sent it; null for a message from a person. */
  readonly from: string | null;
}

export interface OpenBotPin {
  readonly messageId: string;
  readonly taskId: string | null;
  readonly threadTitle: string | null;
  readonly fromUser: boolean;
  readonly text: string;
  readonly createdAt: string;
}

export interface OpenBotSearchHit {
  readonly agentId: string;
  readonly taskId: string | null;
  readonly messageId: string;
  readonly text: string;
  readonly createdAt: string;
  readonly fromUser: boolean;
}

export interface OpenBotWorkflow {
  readonly id: string;
  readonly title: string;
  readonly steps: number;
  readonly paused: boolean;
  readonly lastRun: { readonly status: string; readonly at: string } | null;
  /** The run in progress, which can be stopped. */
  readonly activeRunId: string | null;
  /** The step waiting for a person to approve it. */
  readonly approvalStepId: string | null;
}

export interface OpenBotUpcomingRun {
  readonly id: string;
  readonly name: string;
  readonly owner: OpenBotOwner;
  readonly at: string;
}

/** Everything beyond chatting. Each call rejects with a readable error. */
export interface OpenBotFeatures {
  listRoutines(owner: OpenBotOwner): Promise<OpenBotRoutine[]>;
  /** Creates a routine, or changes the one with `routineId`. */
  saveRoutine(
    owner: OpenBotOwner,
    routineId: string | null,
    draft: OpenBotRoutineDraft,
  ): Promise<void>;
  setRoutineActive(owner: OpenBotOwner, routineId: string, active: boolean): Promise<void>;
  deleteRoutine(owner: OpenBotOwner, routineId: string): Promise<void>;
  runRoutine(owner: OpenBotOwner, routineId: string): Promise<void>;
  listRoutineRuns(owner: OpenBotOwner, routineId: string): Promise<OpenBotRoutineRun[]>;

  listMemories(owner: OpenBotOwner): Promise<OpenBotMemory[]>;
  saveMemory(owner: OpenBotOwner, memoryId: string | null, text: string): Promise<void>;
  deleteMemory(owner: OpenBotOwner, memoryId: string): Promise<void>;

  listSkills(agentId: string): Promise<OpenBotSkill[]>;
  setSkillEnabled(agentId: string, skillId: string, enabled: boolean): Promise<void>;

  listFiles(owner: OpenBotOwner): Promise<OpenBotStoredFile[]>;
  deleteFile(fileId: string): Promise<void>;

  listBrowserTabs(agentId: string): Promise<OpenBotBrowserTab[]>;
  /** A picture of the page as a data URL. */
  previewBrowserTab(tabId: string): Promise<string>;
  controlBrowserTab(tabId: string, action: "back" | "forward" | "reload" | "close"): Promise<void>;

  listQueue(agentId: string): Promise<OpenBotQueuedMessage[]>;
  /** Hands a waiting message to the answer in progress. */
  sendQueuedNow(agentId: string, deliveryId: string, turnId: string): Promise<void>;
  cancelQueued(agentId: string, deliveryId: string): Promise<void>;

  listPins(agentId: string): Promise<OpenBotPin[]>;
  setPinned(
    agentId: string,
    taskId: string | null,
    messageId: string,
    pinned: boolean,
  ): Promise<void>;
  search(query: string, agentId: string | null): Promise<OpenBotSearchHit[]>;

  retryTurn(agentId: string, turnId: string): Promise<void>;
  renameThread(agentId: string, taskId: string, title: string): Promise<void>;
  closeThread(agentId: string, taskId: string): Promise<void>;
  deleteThread(agentId: string, taskId: string): Promise<void>;
  /** Starts a new thread that continues from one message; resolves to its id. */
  branchThread(agentId: string, taskId: string | null, messageId: string): Promise<string>;

  listWorkflows(): Promise<OpenBotWorkflow[]>;
  startWorkflow(workflowId: string): Promise<void>;
  stopWorkflowRun(runId: string): Promise<void>;
  decideWorkflowStep(stepId: string, approved: boolean): Promise<void>;
  setWorkflowPaused(workflowId: string, paused: boolean): Promise<void>;
  /** Routine runs planned for the next days, soonest first. */
  listUpcoming(): Promise<OpenBotUpcomingRun[]>;

  /** Turns a microphone recording into text. */
  transcribe(recording: Blob): Promise<string>;
}

export interface OpenBotPendingApproval {
  readonly requestId: string | number;
  readonly agentId: string;
  readonly threadId: string;
  readonly kind: "command" | "file-change" | "permissions";
  readonly command: string | null;
  readonly cwd: string | null;
  readonly reason: string | null;
}

/** The bot's browser needs a person, for example to sign in. */
export interface OpenBotPendingTakeover {
  readonly requestId: string | number;
  readonly agentId: string;
  readonly threadId: string;
  readonly tabId: string;
}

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
  readonly pendingApprovals: readonly OpenBotPendingApproval[];
  readonly pendingTakeovers: readonly OpenBotPendingTakeover[];
  /** Null until a server is connected. */
  readonly capabilities: OpenBotCapabilities | null;
  readonly changes: Readonly<Record<OpenBotChangeTopic, number>>;
  readonly totalUnread: number;
  readonly activeView: OpenBotActiveView;
}

export interface OpenBotBridge {
  readonly features: OpenBotFeatures;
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
  openNewChannel(): void;
  openSettings(): void;
  openSignIn(): void;
  /** Stops following the open chat, so replies count as unread again. */
  closeConversation(): void;
  newThread(agentId: string): void;
  stopTurn(): Promise<void>;
  /** Both resolve to false when the message was not sent, so the draft can be kept. */
  sendMessage(text: string, attachmentIds: readonly string[]): Promise<boolean>;
  sendChannelMessage(text: string, attachmentIds: readonly string[]): Promise<boolean>;
  uploadFile(file: File): Promise<string>;
  discardFile(attachmentId: string): void;
  loadAttachment(attachmentId: string): Promise<boolean>;
  /** The loaded bytes as an object URL, for a file outside the open chat. */
  attachmentUrl(attachmentId: string): string | null;
  saveAttachment(attachmentId: string): Promise<void>;
  setAgentModel(
    agentId: string,
    provider: string,
    model: string,
    reasoningEffort?: string,
  ): Promise<void>;
  answerPrompt(requestId: string | number, answers: Record<string, string[]>): Promise<boolean>;
  /** Both resolve to false when the answer did not reach the server. */
  answerApproval(requestId: string | number, accept: boolean): Promise<boolean>;
  answerTakeover(requestId: string | number, done: boolean): Promise<boolean>;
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
