// Local API client - calls our lightweight Node.js API server
// This bypasses Gateway auth and provides real system data

import type {
  SystemMetrics, ProcessInfo, HealthData, AgentInfo,
  CronData, ModelsData, ModelInfo, MemoryFile, MemoryFilesData,
  DiagIssue, DoctorData, UsageSummary, ModelStat, DateStat,
  UsageData, KeyEntry, KeysData, SearchItem,
  OpenClawStatus, TokenLogDay, TokenLogWeek,
  DashboardInitData, PermissionsData, PermissionInfo, PermissionClient,
  UpdateStatusData,
} from './types';

const API_BASE = import.meta.env.VITE_API_URL || '';

async function fetchAPI<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

// Re-export types for convenience
export type {
  SystemMetrics, ProcessInfo, HealthData, AgentInfo,
  CronData, ModelsData, ModelInfo, MemoryFile, MemoryFilesData,
  DiagIssue, DoctorData, UsageSummary, ModelStat, DateStat,
  UsageData, KeyEntry, KeysData, SearchItem,
  OpenClawStatus, TokenLogDay, TokenLogWeek,
  DashboardInitData, PermissionsData, PermissionInfo, PermissionClient,
  UpdateStatusData,
};

export const getSystemMetrics = () => fetchAPI<SystemMetrics>('/api/system');
export const getProcesses = () => fetchAPI<ProcessInfo[]>('/api/processes');
export const getHealth = () => fetchAPI<HealthData>('/api/health');
export const getAgents = () => fetchAPI<AgentInfo[]>('/api/agents');
export const getCronJobs = () => fetchAPI<CronData>('/api/cron');
export const getModels = () => fetchAPI<ModelsData>('/api/models');
export const getSessions = () => fetchAPI<unknown[]>('/api/sessions');

// ─── POST helpers ───
async function postAPI<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}

// Cron CRUD
export const cronRun = (id: string) => postAPI<{ ok: boolean; result: string }>('/api/cron/run', { id });
export const cronToggle = (id: string, enabled: boolean) => postAPI<{ ok: boolean }>('/api/cron/toggle', { id, enabled });
export const cronDelete = (id: string) => postAPI<{ ok: boolean }>('/api/cron/delete', { id });
export const cronAdd = (data: { name: string; schedule: string; tz?: string; message: string; agentId?: string }) =>
  postAPI<{ ok: boolean; result: string }>('/api/cron/add', data);

// Memory
export const getMemoryFiles = () => fetchAPI<MemoryFilesData>('/api/memory/files');
export const readMemoryFile = (path: string) => postAPI<{ path: string; content: string }>('/api/memory/read', { path });
export const writeMemoryFile = (path: string, content: string) => postAPI<{ ok: boolean }>('/api/memory/write', { path, content });

// Doctor / Diagnostics
export const getDoctor = () => fetchAPI<DoctorData>('/api/doctor');

// Subagents
export const getSubagents = () => fetchAPI<{ sessions: unknown[] }>('/api/subagents');
export const spawnSubagent = (task: string, agentId?: string, model?: string) =>
  postAPI<{ ok: boolean; result: string }>('/api/subagents/spawn', { task, agentId, model });
export const killSubagent = (sessionKey: string) =>
  postAPI<{ ok: boolean }>('/api/subagents/kill', { sessionKey });

// Usage
export const getUsage = () => fetchAPI<UsageData>('/api/usage');

// API Keys
export const getKeys = () => fetchAPI<KeysData>('/api/keys');
export const updateKey = (data: { action: string; id?: string; provider?: string; key?: string; category?: string; baseUrl?: string }) =>
  postAPI<{ ok: boolean; error?: string }>('/api/keys', data);

// Search items for CmdK
export const getSearchItems = () => fetchAPI<{ items: SearchItem[] }>('/api/search/items');

// OpenClaw status + install
export const getOpenClawStatus = () => fetchAPI<OpenClawStatus>('/api/openclaw-status');
export const installOpenClaw = () => postAPI<{ ok: boolean; log?: string; error?: string }>('/api/openclaw-install', {});

// Custom models CRUD
export const getCustomModels = () => fetchAPI<{ models: ModelInfo[] }>('/api/custom-models');
export const addCustomModel = (data: Partial<ModelInfo> & { alias?: string }) =>
  postAPI<{ ok: boolean; error?: string }>('/api/custom-models', { action: 'add', ...data });
export const updateCustomModel = (data: Partial<ModelInfo> & { alias?: string }) =>
  postAPI<{ ok: boolean; error?: string }>('/api/custom-models', { action: 'update', ...data });
export const deleteCustomModel = (key: string) =>
  postAPI<{ ok: boolean; error?: string }>('/api/custom-models', { action: 'delete', key });

// Token log
export const getTokenLog = (range: 'today' | 'week' = 'week') =>
  fetchAPI<TokenLogDay | TokenLogWeek>(`/api/token-log?range=${range}`);
export const recordTokenUsage = (model: string, tokens: number) =>
  postAPI<{ ok: boolean }>('/api/token-log', { model, tokens });

// Dashboard batch init (parallel fetch for fast first load)
export const getDashboardInit = () => fetchAPI<DashboardInitData>('/api/dashboard-init');

// Permissions
export const getPermissions = () => fetchAPI<PermissionsData>('/api/permissions');
export const openSystemSettings = (url: string) =>
  postAPI<{ ok: boolean; error?: string }>('/api/permissions/open-settings', { url });
export const revokePermission = (service: string, bundleId?: string) =>
  postAPI<{ ok: boolean; result?: string; error?: string }>('/api/permissions/revoke', { service, bundleId });

// Config
export const getConfig = () => fetchAPI<Record<string, unknown>>('/api/config');
export const saveConfig = (path: string, value: unknown) =>
  postAPI<{ ok: boolean }>('/api/config', { path, value });
export const writeFullConfig = (config: object) =>
  postAPI<{ ok: boolean }>('/api/config', { action: 'write', config });
export const getUpdateStatus = () => fetchAPI<UpdateStatusData>('/api/update-status');
export const performUpdate = () => postAPI<{ ok: boolean; oldVersion?: string; newVersion?: string }>('/api/update-perform', {});
export const getConfigAgents = () => fetchAPI<unknown[]>('/api/config/agents');
export const getConfigChannels = () => fetchAPI<unknown[]>('/api/config/channels');
export const getConfigPlugins = () => fetchAPI<unknown[]>('/api/config/plugins');
export const getConfigHooks = () => fetchAPI<unknown[]>('/api/config/hooks');
