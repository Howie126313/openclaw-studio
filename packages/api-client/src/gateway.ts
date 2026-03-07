// OpenClaw Gateway API client
import type { InvokeRequest, InvokeResponse } from './types';

const GATEWAY_URL = import.meta.env.VITE_GATEWAY_URL || 'http://127.0.0.1:18789';
const GATEWAY_TOKEN = import.meta.env.VITE_GATEWAY_TOKEN || '';

export async function invokeGateway<T = unknown>(req: InvokeRequest): Promise<T> {
  const res = await fetch(`${GATEWAY_URL}/tools/invoke`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(GATEWAY_TOKEN ? { Authorization: `Bearer ${GATEWAY_TOKEN}` } : {}),
    },
    body: JSON.stringify(req),
  });
  const data: InvokeResponse<T> = await res.json();
  if (!data.ok) throw new Error(data.error?.message || 'Gateway error');
  return data.result as T;
}

export async function fetchHealth() {
  const res = await fetch(`${GATEWAY_URL}/health`, {
    headers: GATEWAY_TOKEN ? { Authorization: `Bearer ${GATEWAY_TOKEN}` } : {},
  });
  return res.json();
}

// Convenience wrappers
export async function getSessionsList() {
  return invokeGateway({ tool: 'sessions_list', args: { limit: 50, messageLimit: 1 } });
}

export async function getAgentsList() {
  return invokeGateway({ tool: 'agents_list', args: {} });
}

export async function getSessionStatus(sessionKey?: string) {
  return invokeGateway({
    tool: 'session_status',
    args: sessionKey ? { sessionKey } : {},
  });
}

export async function searchMemory(query: string) {
  return invokeGateway({
    tool: 'memory_search',
    args: { query, maxResults: 20 },
  });
}

export { GATEWAY_URL };
