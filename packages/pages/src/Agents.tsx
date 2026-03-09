import React, { useState } from 'react';
import { Typography, Row, Col, Tag, Badge, Descriptions, Button, Space } from 'antd';
import {
  RobotOutlined, SettingOutlined, ReloadOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';
import { PageSkeleton } from '@openclaw-dash/ui/components/PageSkeleton';
import { usePolling } from '@openclaw-dash/ui/hooks/usePolling';
import { getAgents, getHealth } from '@openclaw-dash/api-client';
import type { AgentInfo, HealthData } from '@openclaw-dash/api-client';

const { Title, Text } = Typography;

export const Agents: React.FC = () => {
  const { data: agents, loading, refresh } = usePolling(getAgents, 30000);
  const { data: health } = usePolling(getHealth, 30000);
  const [selected, setSelected] = useState<string | null>(null);

  const agentList = agents || [];
  const selectedId = selected || (agentList.length > 0 ? agentList[0].id : null);
  const selectedAgent = agentList.find(a => a.id === selectedId);

  // Get session info from health data
  const getAgentHealth = (agentId: string) => {
    if (!health?.agents) return null;
    return (health as HealthData & { agents: Array<{ agentId: string; sessions: { count: number; recent?: Array<{ key: string; updatedAt: number; age: number }> }; heartbeat: { enabled: boolean; every: string } }> }).agents.find(a => a.agentId === agentId);
  };

  if (loading && !agents) {
    return <PageSkeleton statCards={0} blocks={2} />;
  }

  const agentHealth = selectedAgent ? getAgentHealth(selectedAgent.id) : null;

  return (
    <div style={{ padding: '0 4px' }}>
      <Row gutter={[16, 16]}>
        {/* Agent List */}
        <Col xs={24} lg={8}>
          <GlassCard style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Title level={5} style={{ color: '#e4e4ec', margin: 0 }}>
                <RobotOutlined style={{ marginRight: 8, color: '#7c3aed' }} />
                智能体列表
              </Title>
              <Button type="text" icon={<ReloadOutlined />} style={{ color: '#8b8ba3' }} onClick={refresh} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {agentList.map((agent: AgentInfo) => {
                const ah = getAgentHealth(agent.id);
                return (
                  <div
                    key={agent.id}
                    onClick={() => setSelected(agent.id)}
                    className="glass-card"
                    style={{
                      padding: '14px 16px',
                      borderRadius: 14,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      border: selectedId === agent.id
                        ? '1px solid rgba(0,112,243,0.4)'
                        : '1px solid rgba(255,255,255,0.06)',
                      background: selectedId === agent.id
                        ? 'rgba(0,112,243,0.08)'
                        : 'rgba(22,22,35,0.4)',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span style={{ fontSize: 28 }}>{agent.identityEmoji || '🤖'}</span>
                      <div>
                        <div style={{ fontWeight: 600 }}>{agent.identityName || agent.name}</div>
                        <div style={{ fontSize: 12, color: '#8b8ba3' }}>
                          {agent.id} · {ah?.sessions?.count || 0} sessions
                        </div>
                      </div>
                    </div>
                    <Badge color={agent.isDefault ? '#00c853' : '#8b8ba3'} />
                  </div>
                );
              })}
            </div>
          </GlassCard>
        </Col>

        {/* Agent Detail */}
        <Col xs={24} lg={16}>
          {selectedAgent ? (
            <GlassCard style={{ padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <span style={{ fontSize: 42 }}>{selectedAgent.identityEmoji || '🤖'}</span>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Title level={4} style={{ color: '#e4e4ec', margin: 0 }}>
                        {selectedAgent.identityName || selectedAgent.name}
                      </Title>
                      {selectedAgent.isDefault && (
                        <Tag color="blue" style={{ borderRadius: 6, border: 'none' }}>默认</Tag>
                      )}
                    </div>
                    <Text style={{ color: '#8b8ba3' }}>ID: {selectedAgent.id}</Text>
                  </div>
                </div>
                <Space>
                  <Button type="default" icon={<SettingOutlined />}>配置</Button>
                </Space>
              </div>

              <Descriptions
                bordered={false}
                column={2}
                size="small"
                labelStyle={{ color: '#8b8ba3', paddingBottom: 12 }}
                contentStyle={{ color: '#e4e4ec', paddingBottom: 12 }}
              >
                <Descriptions.Item label="模型">{selectedAgent.model}</Descriptions.Item>
                <Descriptions.Item label="工作区">{selectedAgent.workspace}</Descriptions.Item>
                <Descriptions.Item label="心跳">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ClockCircleOutlined style={{ color: agentHealth?.heartbeat?.enabled ? '#00c853' : '#8b8ba3' }} />
                    {agentHealth?.heartbeat?.enabled ? ((agentHealth.heartbeat as unknown as { every?: string }).every ?? '已配置') : '已禁用'}
                  </span>
                </Descriptions.Item>
                <Descriptions.Item label="会话数">{agentHealth?.sessions?.count || 0}</Descriptions.Item>
                <Descriptions.Item label="路由绑定">
                  <Tag style={{ borderRadius: 6, background: 'rgba(0,112,243,0.1)', border: 'none', color: '#0070f3' }}>
                    {selectedAgent.isDefault ? 'default' : `telegram:${selectedAgent.id}`}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="绑定数">{selectedAgent.bindings}</Descriptions.Item>
              </Descriptions>

              {/* Recent Sessions from health data */}
              {agentHealth?.sessions && (
                <div style={{ marginTop: 24 }}>
                  <Title level={5} style={{ color: '#e4e4ec', marginBottom: 12 }}>最近会话</Title>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {((agentHealth.sessions as { recent?: Array<{ key: string; updatedAt: number; age: number }> }).recent || []).slice(0, 5).map((session) => {
                      const ageStr = session.age < 60000 ? '刚刚' :
                        session.age < 3600000 ? `${Math.floor(session.age / 60000)}分钟前` :
                        `${Math.floor(session.age / 3600000)}小时前`;
                      const shortKey = session.key.replace('agent:' + selectedAgent.id + ':', '');
                      return (
                        <div
                          key={session.key}
                          className="glass-card"
                          style={{ padding: '10px 16px', borderRadius: 10, display: 'flex', justifyContent: 'space-between' }}
                        >
                          <Text style={{ fontSize: 13, fontFamily: 'monospace' }} ellipsis>
                            {shortKey}
                          </Text>
                          <Text style={{ color: '#8b8ba3', fontSize: 12, whiteSpace: 'nowrap', marginLeft: 12 }}>
                            {ageStr}
                          </Text>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </GlassCard>
          ) : (
            <GlassCard style={{ padding: 40, textAlign: 'center' }}>
              <Text style={{ color: '#8b8ba3' }}>选择一个智能体查看详情</Text>
            </GlassCard>
          )}
        </Col>
      </Row>
    </div>
  );
};
