import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Input, Button, Select, Avatar, Tooltip, Empty, Badge, Drawer } from 'antd';
import {
  SendOutlined, RobotOutlined, UserOutlined,
  PlusOutlined, HistoryOutlined, DeleteOutlined,
  MessageOutlined, CloseOutlined, LeftOutlined,
} from '@ant-design/icons';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  streaming?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  agent: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

const SESSIONS_KEY = 'openclaw-chat-sessions';
const ACTIVE_SESSION_KEY = 'openclaw-chat-active';

const AGENTS = [
  { value: 'main', label: '🤖 Main Agent' },
  { value: 'coder', label: '💻 Coder' },
  { value: 'research', label: '🔍 Research' },
  { value: 'digest', label: '📋 Digest' },
];

function loadSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveSessions(sessions: ChatSession[]) {
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
}

function createSession(agent = 'main'): ChatSession {
  return {
    id: `sess-${Date.now()}`,
    title: '新对话',
    agent,
    messages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function titleFromMsg(content: string): string {
  return content.replace(/\n/g, ' ').slice(0, 24) || '新对话';
}

// ─── Floating Chat Button + Drawer ──────────────────────────────────────────

interface ChatPanelProps {
  isDark?: boolean;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({ isDark = true }) => {
  const [open, setOpen] = useState(false);
  const [sessions, setSessions] = useState<ChatSession[]>(() => loadSessions());
  const [activeId, setActiveId] = useState<string | null>(() => {
    const saved = localStorage.getItem(ACTIVE_SESSION_KEY);
    const all = loadSessions();
    if (saved && all.find(s => s.id === saved)) return saved;
    return all[0]?.id || null;
  });
  const [showHistory, setShowHistory] = useState(false);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const activeSession = sessions.find(s => s.id === activeId) || null;

  useEffect(() => { saveSessions(sessions); }, [sessions]);
  useEffect(() => { if (activeId) localStorage.setItem(ACTIVE_SESSION_KEY, activeId); }, [activeId]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [activeSession?.messages]);
  useEffect(() => {
    if (open && !showHistory) setTimeout(() => inputRef.current?.focus(), 300);
  }, [open, showHistory]);

  const updateSession = useCallback((id: string, updater: (s: ChatSession) => ChatSession) => {
    setSessions(prev => prev.map(s => s.id === id ? updater(s) : s));
  }, []);

  const createNew = () => {
    const s = createSession(activeSession?.agent || 'main');
    setSessions(prev => [s, ...prev]);
    setActiveId(s.id);
    setShowHistory(false);
    setInput('');
  };

  const deleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSessions(prev => {
      const next = prev.filter(s => s.id !== id);
      if (activeId === id) setActiveId(next[0]?.id || null);
      return next;
    });
  };

  const sendMessage = async () => {
    if (!input.trim() || streaming) return;
    const text = input.trim();
    setInput('');

    let sessionId = activeId;
    if (!sessionId) {
      const s = createSession();
      setSessions(prev => [s, ...prev]);
      setActiveId(s.id);
      sessionId = s.id;
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    const assistantMsg: ChatMessage = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
      streaming: true,
    };

    setSessions(prev => prev.map(s => {
      if (s.id !== sessionId) return s;
      return {
        ...s,
        messages: [...s.messages, userMsg, assistantMsg],
        title: s.messages.length === 0 ? titleFromMsg(text) : s.title,
        updatedAt: new Date().toISOString(),
      };
    }));

    setStreaming(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const currentSession = sessions.find(s => s.id === sessionId);
      const agent = currentSession?.agent || 'main';

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, agent }),
        signal: ctrl.signal,
      });

      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}: ${await res.text().catch(() => 'unknown')}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const raw = line.slice(6).trim();
          if (!raw) continue;
          try {
            const evt = JSON.parse(raw);
            if (evt.type === 'token' && evt.content) {
              fullContent += evt.content;
              setSessions(prev => prev.map(s => {
                if (s.id !== sessionId) return s;
                return {
                  ...s,
                  messages: s.messages.map(m =>
                    m.id === assistantMsg.id ? { ...m, content: fullContent } : m
                  ),
                };
              }));
            } else if (evt.type === 'error') {
              throw new Error(evt.content || '服务端错误');
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message !== '服务端错误') continue;
            throw parseErr;
          }
        }
      }

      setSessions(prev => prev.map(s => {
        if (s.id !== sessionId) return s;
        return {
          ...s,
          messages: s.messages.map(m =>
            m.id === assistantMsg.id
              ? { ...m, content: fullContent || '(无回复)', streaming: false }
              : m
          ),
          updatedAt: new Date().toISOString(),
        };
      }));
    } catch (err: unknown) {
      if ((err as Error).name === 'AbortError') return;
      const errMsg = err instanceof Error ? err.message : '未知错误';
      setSessions(prev => prev.map(s => {
        if (s.id !== sessionId) return s;
        return {
          ...s,
          messages: s.messages.map(m =>
            m.id === assistantMsg.id
              ? { ...m, content: `⚠️ 请求失败: ${errMsg}`, streaming: false }
              : m
          ),
        };
      }));
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const textPrimary = isDark ? '#e4e4ec' : '#1a1a2e';
  const textSecondary = isDark ? '#8b8ba3' : '#6b6b80';
  const inputBg = isDark ? 'rgba(22,22,35,0.7)' : 'rgba(0,0,0,0.04)';
  const border = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
  const cardBg = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)';

  const historyView = (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ padding: '14px 16px', borderBottom: `1px solid ${border}`, display: 'flex', alignItems: 'center', gap: 8 }}>
        <Button type="text" icon={<LeftOutlined />} onClick={() => setShowHistory(false)} style={{ color: textSecondary, padding: 0, width: 28, height: 28 }} />
        <span style={{ flex: 1, fontWeight: 600, fontSize: 15, color: textPrimary }}>历史会话</span>
        <Button type="text" icon={<PlusOutlined />} onClick={createNew} style={{ color: '#0070f3', padding: 0, width: 28, height: 28 }} />
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
        {sessions.length === 0 ? (
          <Empty description="暂无历史会话" image={Empty.PRESENTED_IMAGE_SIMPLE} style={{ marginTop: 60, color: textSecondary }} />
        ) : sessions.map(s => (
          <div
            key={s.id}
            onClick={() => { setActiveId(s.id); setShowHistory(false); }}
            style={{
              padding: '10px 12px', borderRadius: 10, cursor: 'pointer',
              background: s.id === activeId ? (isDark ? 'rgba(0,112,243,0.15)' : 'rgba(0,112,243,0.08)') : 'transparent',
              border: `1px solid ${s.id === activeId ? 'rgba(0,112,243,0.3)' : 'transparent'}`,
              display: 'flex', alignItems: 'center', gap: 10, transition: 'background 0.15s',
            }}
          >
            <RobotOutlined style={{ color: '#0070f3', fontSize: 16, flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.title}</div>
              <div style={{ fontSize: 11, color: textSecondary, marginTop: 1 }}>
                {s.messages.length} 条消息 · {AGENTS.find(a => a.value === s.agent)?.label?.replace(/^.+ /, '') || s.agent}
              </div>
            </div>
            <Button type="text" size="small" icon={<DeleteOutlined />} onClick={(e) => deleteSession(s.id, e)}
              style={{ color: '#ff4d4f', opacity: 0.6, padding: 0, width: 24, height: 24, flexShrink: 0 }} />
          </div>
        ))}
      </div>
    </div>
  );

  const chatView = (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div style={{ padding: '12px 16px', borderBottom: `1px solid ${border}`, display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <RobotOutlined style={{ color: '#0070f3', fontSize: 17 }} />
        <span style={{ fontWeight: 600, fontSize: 15, color: textPrimary, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {activeSession?.title || '对话'}
        </span>
        <Select
          value={activeSession?.agent || 'main'}
          onChange={(v) => { if (activeId) updateSession(activeId, s => ({ ...s, agent: v })); }}
          options={AGENTS}
          size="small"
          style={{ width: 130 }}
          popupClassName="glass-dropdown"
        />
        <Tooltip title="历史会话">
          <Button type="text" icon={<HistoryOutlined />} onClick={() => setShowHistory(true)}
            style={{ color: textSecondary, width: 28, height: 28, padding: 0, borderRadius: 6 }} />
        </Tooltip>
        <Tooltip title="新建对话">
          <Button type="text" icon={<PlusOutlined />} onClick={createNew}
            style={{ color: textSecondary, width: 28, height: 28, padding: 0, borderRadius: 6 }} />
        </Tooltip>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {!activeSession || activeSession.messages.length === 0 ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: 0.5 }}>
            <RobotOutlined style={{ fontSize: 36, color: '#0070f3' }} />
            <div style={{ fontSize: 14, color: textSecondary }}>向 Openclaw Studio 发送指令</div>
          </div>
        ) : activeSession.messages.map(msg => (
          <div key={msg.id} style={{ display: 'flex', gap: 10, flexDirection: msg.role === 'user' ? 'row-reverse' : 'row' }}>
            <Avatar size={30}
              style={{ background: msg.role === 'user' ? '#0070f3' : 'rgba(124,58,237,0.3)', flexShrink: 0 }}
              icon={msg.role === 'user' ? <UserOutlined /> : <RobotOutlined />} />
            <div style={{ maxWidth: '80%' }}>
              <div style={{
                padding: '10px 14px',
                borderRadius: msg.role === 'user' ? '16px 4px 16px 16px' : '4px 16px 16px 16px',
                background: msg.role === 'user' ? 'rgba(0,112,243,0.85)' : cardBg,
                fontSize: 13.5, lineHeight: 1.6,
                color: msg.role === 'user' ? '#fff' : textPrimary,
                whiteSpace: 'pre-wrap', wordBreak: 'break-word',
              }}>
                {msg.streaming && msg.content === '' ? <TypingDots /> : msg.content}
                {msg.streaming && msg.content !== '' && (
                  <span style={{ display: 'inline-block', width: 2, height: 14, background: '#0070f3', marginLeft: 2, verticalAlign: 'text-bottom', animation: 'chatBlink 0.8s infinite' }} />
                )}
              </div>
              <div style={{ fontSize: 10, color: textSecondary, marginTop: 3, textAlign: msg.role === 'user' ? 'right' : 'left' }}>
                {new Date(msg.timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div style={{ padding: '12px 16px', borderTop: `1px solid ${border}`, display: 'flex', gap: 8, flexShrink: 0 }}>
        <Input
          ref={inputRef as React.RefObject<any>}
          value={input}
          onChange={e => setInput(e.target.value)}
          onPressEnter={e => { if (!e.shiftKey) { e.preventDefault(); sendMessage(); } }}
          placeholder="输入指令... (Enter 发送)"
          disabled={streaming}
          style={{ flex: 1, background: inputBg, border: `1px solid ${border}`, borderRadius: 10, color: textPrimary, fontSize: 13.5 }}
        />
        <Button type="primary" icon={<SendOutlined />} onClick={sendMessage}
          loading={streaming} disabled={!input.trim()}
          style={{ borderRadius: 10, flexShrink: 0 }} />
      </div>
    </div>
  );

  return (
    <>
      {/* Floating trigger button */}
      <div
        onClick={() => setOpen(true)}
        style={{
          position: 'fixed', bottom: 28, right: 28, zIndex: 1000,
          width: 52, height: 52, borderRadius: '50%',
          background: 'linear-gradient(135deg, #0070f3 0%, #7c3aed 100%)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', boxShadow: '0 4px 24px rgba(0,112,243,0.4)',
          transition: 'transform 0.2s, box-shadow 0.2s',
        }}
        onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.08)'; e.currentTarget.style.boxShadow = '0 6px 32px rgba(0,112,243,0.55)'; }}
        onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.boxShadow = '0 4px 24px rgba(0,112,243,0.4)'; }}
      >
        <MessageOutlined style={{ color: '#fff', fontSize: 22 }} />
        {streaming && (
          <span style={{
            position: 'absolute', top: -2, right: -2,
            width: 14, height: 14, borderRadius: '50%',
            background: '#00c853', border: '2px solid #0e0e18',
            animation: 'chatBlink 1s infinite',
          }} />
        )}
      </div>

      {/* Drawer */}
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        placement="right"
        width={440}
        closable={false}
        styles={{
          body: { padding: 0, height: '100%', display: 'flex', flexDirection: 'column' },
          header: { display: 'none' },
          wrapper: { boxShadow: '-8px 0 40px rgba(0,0,0,0.35)' },
        }}
        rootClassName="chat-drawer"
      >
        {showHistory ? historyView : chatView}
      </Drawer>

      <style>{`
        @keyframes chatBlink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
        .chat-drawer .ant-drawer-content {
          background: ${isDark ? 'rgba(14,14,24,0.97)' : 'rgba(255,255,255,0.97)'} !important;
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
        }
      `}</style>
    </>
  );
};

const TypingDots: React.FC = () => (
  <span style={{ display: 'inline-flex', gap: 3, alignItems: 'center', height: 18 }}>
    {[0, 1, 2].map(i => (
      <span key={i} style={{
        width: 6, height: 6, borderRadius: '50%', background: '#8b8ba3',
        display: 'inline-block', animation: `dotBounce 1.2s ${i * 0.2}s infinite ease-in-out`,
      }} />
    ))}
    <style>{`
      @keyframes dotBounce {
        0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
        40% { transform: scale(1); opacity: 1; }
      }
    `}</style>
  </span>
);
