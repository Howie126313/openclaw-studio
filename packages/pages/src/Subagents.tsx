import React, { useState } from 'react';
import { Typography, Button, Input, Select, Tag, Spin, Space, message, Popconfirm, Empty } from 'antd';
import {
  RocketOutlined, StopOutlined, ReloadOutlined,
  ThunderboltOutlined, ClockCircleOutlined,
} from '@ant-design/icons';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';
import { usePolling } from '@openclaw-dash/ui/hooks/usePolling';
import { getSubagents, spawnSubagent, killSubagent, getAgents } from '@openclaw-dash/api-client';

const { Title, Text } = Typography;
const { TextArea } = Input;

export const Subagents: React.FC = () => {
  const { data, loading, refresh } = usePolling(getSubagents, 10000);
  const { data: agents } = usePolling(getAgents, 60000);
  const [task, setTask] = useState('');
  const [agentId, setAgentId] = useState<string | undefined>();
  const [model, setModel] = useState<string | undefined>();
  const [spawning, setSpawning] = useState(false);

  const sessions = (data?.sessions || []) as Array<{
    key: string;
    agentId: string;
    status: string;
    updatedAt: number;
    model?: string;
    kind?: string;
  }>;

  const handleSpawn = async () => {
    if (!task.trim()) { message.warning('请输入任务描述'); return; }
    setSpawning(true);
    try {
      await spawnSubagent(task, agentId, model);
      message.success('子智能体已创建');
      setTask('');
      setTimeout(refresh, 2000);
    } catch (e) {
      message.error('创建失败');
    } finally {
      setSpawning(false);
    }
  };

  const handleKill = async (key: string) => {
    await killSubagent(key);
    message.success('已终止');
    refresh();
  };

  const formatAge = (ts: number) => {
    const diff = Date.now() - ts;
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
    return `${Math.floor(diff / 86400000)}天前`;
  };

  return (
    <div style={{ padding: '0 4px' }}>
      {/* Spawn Panel */}
      <GlassCard style={{ padding: 24, marginBottom: 16 }}>
        <Title level={5} style={{ color: '#e4e4ec', marginBottom: 16 }}>
          <RocketOutlined style={{ marginRight: 8, color: '#0070f3' }} />
          创建子智能体
        </Title>
        <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
          <Select
            placeholder="Agent (可选)"
            allowClear
            value={agentId}
            onChange={setAgentId}
            style={{ width: 200 }}
          >
            {(agents || []).map((a: { id: string; name: string; identityName?: string }) => (
              <Select.Option key={a.id} value={a.id}>{a.identityName || a.name || a.id}</Select.Option>
            ))}
          </Select>
          <Select
            placeholder="Model (可选)"
            allowClear
            value={model}
            onChange={setModel}
            style={{ width: 200 }}
          >
            <Select.Option value="opus4.6">Claude Opus 4.6</Select.Option>
            <Select.Option value="opus">Claude Opus 4.5</Select.Option>
            <Select.Option value="kimi">Kimi K2.5</Select.Option>
          </Select>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <TextArea
            value={task}
            onChange={(e) => setTask(e.target.value)}
            placeholder="输入任务描述... 例：搜索最新的 AI 新闻并总结"
            rows={2}
            style={{ flex: 1, background: 'rgba(22,22,35,0.5)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12 }}
          />
          <Button
            type="primary"
            icon={<ThunderboltOutlined />}
            loading={spawning}
            onClick={handleSpawn}
            size="large"
            style={{ borderRadius: 12, height: 'auto', minWidth: 100 }}
          >
            派发
          </Button>
        </div>
      </GlassCard>

      {/* Sessions List */}
      <GlassCard style={{ padding: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Title level={5} style={{ color: '#e4e4ec', margin: 0 }}>
            活跃会话
          </Title>
          <Space>
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>{sessions.length} 个会话</Text>
            <Button type="text" icon={<ReloadOutlined />} onClick={refresh} style={{ color: '#8b8ba3' }} />
          </Space>
        </div>

        {loading && !data ? (
          <div style={{ textAlign: 'center', padding: 40 }}><Spin size="large" /></div>
        ) : sessions.length === 0 ? (
          <Empty description={<Text style={{ color: '#8b8ba3' }}>暂无活跃会话</Text>} style={{ padding: 40 }} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {sessions.map((s) => (
              <div key={s.key} className="glass-card" style={{ padding: '14px 18px', borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <Text style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 600 }} ellipsis>
                      {s.key}
                    </Text>
                    <Tag color={s.status === 'active' ? 'green' : s.status === 'idle' ? 'blue' : 'default'} style={{ borderRadius: 6, border: 'none', fontSize: 11 }}>
                      {s.status || 'unknown'}
                    </Tag>
                    {s.kind && (
                      <Tag style={{ borderRadius: 6, border: 'none', background: 'rgba(124,58,237,0.1)', color: '#7c3aed', fontSize: 11 }}>
                        {s.kind}
                      </Tag>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#8b8ba3' }}>
                    <span>Agent: {s.agentId}</span>
                    {s.model && <span>Model: {s.model}</span>}
                    {s.updatedAt && (
                      <span><ClockCircleOutlined style={{ marginRight: 4 }} />{formatAge(s.updatedAt)}</span>
                    )}
                  </div>
                </div>
                <Popconfirm title="终止此会话？" onConfirm={() => handleKill(s.key)} okText="终止" cancelText="取消" okButtonProps={{ danger: true }}>
                  <Button type="text" danger icon={<StopOutlined />} size="small">终止</Button>
                </Popconfirm>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
};
