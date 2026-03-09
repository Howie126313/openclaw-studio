import React, { useState, useRef, useEffect } from 'react';
import { Input, Button, Select, Typography, Spin, Avatar } from 'antd';
import { SendOutlined, RobotOutlined, UserOutlined } from '@ant-design/icons';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';
import { GATEWAY_URL } from '@openclaw-dash/api-client';

const { Text } = Typography;

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  model?: string;
}

const agents = [
  { value: 'main', label: '🤖 RyBot (Main)' },
  { value: 'coder', label: '💻 Coder' },
  { value: 'research', label: '🔍 Research' },
  { value: 'digest', label: '📋 Digest' },
];

export const Chat: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '0',
      role: 'assistant',
      content: '你好老板！我是 RyBot，有什么可以帮你的？🤖',
      timestamp: new Date(),
      model: 'claude-opus-4-6',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [agent, setAgent] = useState('main');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const token = import.meta.env.VITE_GATEWAY_TOKEN || '';
      const res = await fetch(`${GATEWAY_URL}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          model: `openclaw:${agent}`,
          messages: [{ role: 'user', content: userMsg.content }],
          stream: false,
        }),
      });

      if (!res.ok) {
        throw new Error(`API error: ${res.status}`);
      }

      const data = await res.json();
      const reply = data.choices?.[0]?.message?.content || '(无回复)';

      setMessages(prev => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: reply,
          timestamp: new Date(),
          model: data.model || 'claude-opus-4-6',
        },
      ]);
    } catch (e: unknown) {
      setMessages(prev => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `⚠️ 请求失败: ${e instanceof Error ? e.message : '未知错误'}。请确保 Gateway 的 Chat Completions 端点已启用 (gateway.http.endpoints.chatCompletions.enabled=true)`,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 120px)', padding: '0 4px' }}>
      {/* Header */}
      <GlassCard style={{ padding: '12px 20px', marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <RobotOutlined style={{ fontSize: 20, color: '#0070f3' }} />
          <Text style={{ fontWeight: 600, fontSize: 16 }}>对话</Text>
        </div>
        <Select
          value={agent}
          onChange={setAgent}
          options={agents}
          style={{ width: 200 }}
          popupClassName="glass-dropdown"
        />
      </GlassCard>

      {/* Messages */}
      <div
        className="glass-card"
        style={{
          flex: 1,
          padding: 20,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          borderRadius: 20,
        }}
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              display: 'flex',
              gap: 10,
              flexDirection: msg.role === 'user' ? 'row-reverse' : 'row',
            }}
          >
            <Avatar
              style={{
                background: msg.role === 'user' ? '#0070f3' : 'rgba(124,58,237,0.3)',
                flexShrink: 0,
              }}
              icon={msg.role === 'user' ? <UserOutlined /> : <RobotOutlined />}
            />
            <div>
              <div className={`chat-bubble ${msg.role}`}>
                <div style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</div>
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: '#8b8ba3',
                  marginTop: 4,
                  textAlign: msg.role === 'user' ? 'right' : 'left',
                }}
              >
                {msg.timestamp.toLocaleTimeString('zh-CN')}
                {msg.model && ` · ${msg.model}`}
              </div>
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: 'flex', gap: 10 }}>
            <Avatar style={{ background: 'rgba(124,58,237,0.3)' }} icon={<RobotOutlined />} />
            <div className="chat-bubble assistant">
              <Spin size="small" />
              <span style={{ marginLeft: 8, color: '#8b8ba3' }}>思考中...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div style={{ marginTop: 16, display: 'flex', gap: 12 }}>
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onPressEnter={sendMessage}
          placeholder="输入消息..."
          size="large"
          disabled={loading}
          style={{
            background: 'rgba(22, 22, 35, 0.6)',
            backdropFilter: 'blur(var(--blur))',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 14,
          }}
        />
        <Button
          type="primary"
          icon={<SendOutlined />}
          onClick={sendMessage}
          loading={loading}
          size="large"
          style={{ borderRadius: 14, minWidth: 50 }}
        />
      </div>
    </div>
  );
};
