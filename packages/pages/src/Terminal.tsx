import React, { useEffect, useRef, useState } from 'react';
import { Typography, Button, Select, Space, Tag, message } from 'antd';
import {
  CodeOutlined,
  PlusOutlined,
  CloseOutlined,
  DesktopOutlined,
  ClearOutlined,
} from '@ant-design/icons';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';

const { Title, Text } = Typography;

interface TerminalSession {
  id: string;
  name: string;
  ws: WebSocket;
  terminal: XTerm;
  fitAddon: FitAddon;
  container: HTMLDivElement;
  createdAt: number;
}

const API_HOST = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5181';
const WS_URL = API_HOST.replace(/^http/, 'ws') + '/terminal';

export const Terminal: React.FC = () => {
  const [sessions, setSessions] = useState<TerminalSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const sessionCounter = useRef(1);
  const containerRef = useRef<HTMLDivElement>(null);
  const sessionsRef = useRef<TerminalSession[]>([]);

  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  // Create a new terminal session
  const createSession = () => {
    if (isConnecting) return;
    setIsConnecting(true);

    const sessionId = `term-${Date.now()}-${sessionCounter.current++}`;
    const sessionName = `Terminal ${sessionCounter.current - 1}`;

    // Create container for this terminal
    const container = document.createElement('div');
    container.style.width = '100%';
    container.style.height = '100%';
    container.style.display = 'none'; // Hidden by default

    // Create xterm instance
    const terminal = new XTerm({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: 'Menlo, Monaco, "Courier New", monospace',
      theme: {
        background: '#0a0a0f',
        foreground: '#e4e4ec',
        cursor: '#0070f3',
        selectionBackground: 'rgba(0, 112, 243, 0.3)',
        black: '#0a0a0f',
        red: '#ff3b30',
        green: '#00c853',
        yellow: '#ff9500',
        blue: '#0070f3',
        magenta: '#7c3aed',
        cyan: '#06b6d4',
        white: '#e4e4ec',
        brightBlack: '#5b5b73',
        brightRed: '#ff6b6b',
        brightGreen: '#4ade80',
        brightYellow: '#fbbf24',
        brightBlue: '#3b82f6',
        brightMagenta: '#a855f7',
        brightCyan: '#22d3ee',
        brightWhite: '#ffffff',
      },
      scrollback: 10000,
      rows: 30,
      cols: 80,
    });

    const fitAddon = new FitAddon();
    terminal.loadAddon(fitAddon);

    // Connect WebSocket
    const ws = new WebSocket(`${WS_URL}?id=${sessionId}`);

    ws.onopen = () => {
      terminal.writeln('\r\n\x1b[32m✓ Connected to OpenClaw Terminal\x1b[0m\r\n');
      setIsConnecting(false);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'output') {
          terminal.write(data.data);
        } else if (data.type === 'error') {
          terminal.writeln(`\r\n\x1b[31mError: ${data.message}\x1b[0m\r\n`);
        } else if (data.type === 'exit') {
          terminal.writeln(`\r\n\x1b[33mProcess exited with code ${data.code}\x1b[0m\r\n`);
        }
      } catch {
        // Raw output
        terminal.write(event.data);
      }
    };

    ws.onclose = () => {
      terminal.writeln('\r\n\x1b[31m✗ Connection closed\x1b[0m\r\n');
    };

    ws.onerror = (err) => {
      terminal.writeln(`\r\n\x1b[31m✗ Connection error\x1b[0m\r\n`);
      console.error('WebSocket error:', err);
      setIsConnecting(false);
      message.error('终端连接失败');
    };

    // Send input to server
    terminal.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'input', data }));
      }
    });

    // Handle resize
    terminal.onResize(({ cols, rows }) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'resize', cols, rows }));
      }
    });

    const newSession: TerminalSession = {
      id: sessionId,
      name: sessionName,
      ws,
      terminal,
      fitAddon,
      container,
      createdAt: Date.now(),
    };

    setSessions((prev) => [...prev, newSession]);
    setActiveSessionId(sessionId);
  };

  // Close a session
  const closeSession = (sessionId: string) => {
    const session = sessions.find((s) => s.id === sessionId);
    if (session) {
      session.ws.close();
      session.terminal.dispose();
      session.container.remove();
    }

    const newSessions = sessions.filter((s) => s.id !== sessionId);
    setSessions(newSessions);

    // Switch to another session if closing active one
    if (activeSessionId === sessionId) {
      setActiveSessionId(newSessions.length > 0 ? newSessions[newSessions.length - 1].id : null);
    }
  };

  // Clear terminal
  const clearTerminal = () => {
    const session = sessions.find((s) => s.id === activeSessionId);
    if (session) {
      session.terminal.clear();
    }
  };

  // Initialize first session
  useEffect(() => {
    if (sessions.length === 0 && !isConnecting) {
      createSession();
    }

    return () => {
      // Cleanup all sessions on unmount
      sessionsRef.current.forEach((session) => {
        session.ws.close();
        session.terminal.dispose();
      });
    };
  }, []);

  // Mount terminals to container
  useEffect(() => {
    if (!containerRef.current) return;

    sessions.forEach((session) => {
      // Only mount if not already in container
      if (!containerRef.current!.contains(session.container)) {
        containerRef.current!.appendChild(session.container);
        session.terminal.open(session.container);
        session.fitAddon.fit();
      }

      // Show/hide based on active session
      session.container.style.display = session.id === activeSessionId ? 'block' : 'none';
    });
  }, [sessions, activeSessionId]);

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      const session = sessions.find((s) => s.id === activeSessionId);
      if (session) {
        session.fitAddon.fit();
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [sessions, activeSessionId]);

  return (
    <div style={{ padding: '0 4px', height: 'calc(100vh - 104px)', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <GlassCard style={{ padding: '12px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <CodeOutlined style={{ fontSize: 20, color: '#0070f3' }} />
          <Title level={5} style={{ color: '#e4e4ec', margin: 0 }}>
            终端
          </Title>
        </div>

        <Space>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={createSession}
            loading={isConnecting}
            size="small"
          >
            新建会话
          </Button>
          <Button
            icon={<ClearOutlined />}
            onClick={clearTerminal}
            size="small"
          >
            清屏
          </Button>
        </Space>

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 12 }}>
          <Select
            value={activeSessionId || undefined}
            onChange={setActiveSessionId}
            style={{ width: 160 }}
            size="small"
            placeholder="选择会话"
            options={sessions.map((s) => ({
              value: s.id,
              label: (
                <span>
                  <DesktopOutlined style={{ marginRight: 6 }} />
                  {s.name}
                </span>
              ),
            }))}
          />
          
          {activeSessionId && (
            <Button
              type="text"
              danger
              icon={<CloseOutlined />}
              onClick={() => closeSession(activeSessionId)}
              size="small"
            >
              关闭
            </Button>
          )}
        </div>
      </GlassCard>

      {/* Terminal container */}
      <GlassCard
        style={{
          flex: 1,
          padding: 0,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {sessions.length === 0 ? (
          <div
            style={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#8b8ba3',
            }}
          >
            <CodeOutlined style={{ fontSize: 64, opacity: 0.3, marginBottom: 24 }} />
            <Text style={{ fontSize: 16, marginBottom: 16 }}>没有活动的终端会话</Text>
            <Button type="primary" icon={<PlusOutlined />} onClick={createSession}>
              新建终端会话
            </Button>
          </div>
        ) : (
          <div
            ref={containerRef}
            style={{
              width: '100%',
              height: '100%',
              padding: 12,
              background: '#0a0a0f',
              borderRadius: 12,
            }}
          />
        )}

        {/* Status bar */}
        {activeSessionId && (
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              padding: '6px 12px',
              background: 'rgba(10, 10, 15, 0.9)',
              borderTop: '1px solid rgba(255,255,255,0.06)',
              display: 'flex',
              alignItems: 'center',
              gap: 16,
            }}
          >
            <Tag color="success">
              ● 已连接
            </Tag>
            <Text style={{ color: '#5b5b73', fontSize: 11, fontFamily: 'monospace' }}>
              {sessions.find((s) => s.id === activeSessionId)?.name}
            </Text>
            <Text style={{ color: '#5b5b73', fontSize: 11, marginLeft: 'auto' }}>
              xterm.js + node-pty
            </Text>
          </div>
        )}
      </GlassCard>
    </div>
  );
};
