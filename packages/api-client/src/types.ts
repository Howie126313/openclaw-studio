// ============================================================
// API Client Types - Extracted from original local.ts
// ============================================================

// System metrics
export interface SystemMetrics {
  os: string;
  arch: string;
  hostname: string;
  cpuUsage: number;
  memoryTotal: number;
  memoryUsed: number;
  memoryPercent: number;
  diskTotal: number;
  diskUsed: number;
  diskPercent: number;
  uptime: number;
  loadAvg: number[];
}

// Processes
export interface ProcessInfo {
  pid: number;
  name: string;
  cmdline: string;
  cpu: number;
  mem: string;
  memMb: number;
  status: string;
}

// Health
export interface HealthData {
  ok: boolean;
  ts: number;
  durationMs: number;
  channels: Record<string, {
    configured: boolean;
    running: boolean;
    probe: { ok: boolean; error?: string };
    accounts?: Record<string, { probe: { ok: boolean } }>;
  }>;
  agents: Array<{
    agentId: string;
    name: string;
    isDefault: boolean;
    heartbeat: { enabled: boolean };
    sessions: { count: number };
  }>;
}

// Agents
export interface AgentInfo {
  id: string;
  name: string;
  identityName: string;
  identityEmoji: string;
  workspace: string;
  model: string;
  isDefault: boolean;
  bindings: number;
}

// Cron
export interface CronData {
  jobs: Array<{
    id: string;
    name: string;
    agentId: string;
    enabled: boolean;
    schedule: { kind: string; expr: string; tz: string };
    payload: { kind: string; message: string };
    state: {
      nextRunAtMs: number;
      lastRunAtMs: number;
      lastRunStatus: string;
      lastDurationMs: number;
      consecutiveErrors: number;
    };
  }>;
}

// Models
export interface ModelInfo {
  key: string;
  name: string;
  input: string;
  contextWindow: number;
  local: boolean;
  available: boolean;
  tags: string[];
  provider?: string;
  custom?: boolean;
}

export interface ModelsData {
  count: number;
  models: ModelInfo[];
}

// OpenClaw CLI status
export interface OpenClawStatus {
  installed: boolean;
  version?: string;
  path?: string;
}

// Token log
export interface TokenLogDay {
  date: string;
  models: Record<string, { tokens: number }>;
  total: number;
}

export interface TokenLogWeek {
  days: TokenLogDay[];
}

// Memory
export interface MemoryFile { 
  name: string; 
  path: string; 
  size: number; 
  modified: number 
}

export interface MemoryFilesData { 
  workspace: string; 
  files: MemoryFile[] 
}

// Doctor / Diagnostics
export interface DiagIssue { 
  level: 'ok' | 'warn' | 'error'; 
  message: string 
}

export interface DoctorData { 
  status: Record<string, unknown>; 
  health: HealthData; 
  issues: DiagIssue[]; 
  raw: string 
}

// Usage
export interface UsageSummary {
  totalTokens: number;
  totalCost: number;
  activeSessions: number;
  avgTokensPerSession: number;
}

export interface ModelStat {
  model: string;
  tokens: number;
  sessions: number;
  cost: number;
}

export interface DateStat {
  date: string;
  tokens: number;
  cost: number;
  sessions: number;
}

export interface UsageData {
  summary: UsageSummary;
  byModel: ModelStat[];
  byDate: DateStat[];
  rawSessions: unknown[];
}

// API Keys
export interface KeyEntry {
  id: string;
  name: string;
  provider: string;
  key: string;
  fullKey?: string;
  category: string;
  baseUrl?: string;
}

export interface KeysData {
  keys: KeyEntry[];
  error?: string;
}

// Search items for CmdK
export interface SearchItem {
  type: 'page' | 'cron' | 'agent' | 'skill' | 'memory';
  id: string;
  title: string;
  subtitle?: string;
  url?: string;
  icon?: string;
}

// Terminal Session interface
export interface TerminalSession {
  sessionId: string;
  onData(callback: (data: string) => void): void;
  onExit(callback: (code: number) => void): void;
  write(data: string): void;
  resize(cols: number, rows: number): void;
  close(): void;
}

// Gateway invoke types
export interface InvokeRequest {
  tool: string;
  action?: string;
  args?: Record<string, unknown>;
  sessionKey?: string;
}

export interface InvokeResponse<T = unknown> {
  ok: boolean;
  result?: T;
  error?: { type: string; message: string };
}

// Dashboard batch init
export interface DashboardInitData {
  health: HealthData;
  agents: AgentInfo[];
  models: ModelsData;
  metrics: SystemMetrics;
}

export interface UpdateStatusData {
  currentVersion?: string;
  availability?: {
    available?: boolean;
    hasRegistryUpdate?: boolean;
    latestVersion?: string;
  };
  channel?: string | {
    value?: string;
    label?: string;
  };
  update?: {
    registry?: {
      currentVersion?: string;
      latestVersion?: string;
    };
    [key: string]: unknown;
  };
  error?: string;
}

// Permissions
export interface PermissionClient {
  client: string;
  granted: boolean;
}

export interface PermissionInfo {
  service: string;
  name: string;
  nameCn: string;
  icon: string;
  status: 'granted' | 'denied' | 'unknown';
  clients: PermissionClient[];
  category: 'system' | 'media' | 'storage' | 'data';
  settingsUrl: string;
}

export interface PermissionsData {
  platform: 'macos' | 'windows';
  permissions: PermissionInfo[];
}
