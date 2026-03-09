import React, { useEffect, useState, useCallback } from 'react';
import { Typography, Spin, Empty, Badge, Tag, Row, Col } from 'antd';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  Position,
} from '@xyflow/react';
import type { Node, Edge } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  ApartmentOutlined,
  RobotOutlined,
  CodeOutlined,
  SearchOutlined,
  FileTextOutlined,
  CloudOutlined,
} from '@ant-design/icons';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';
import { getAgents } from '@openclaw-dash/api-client';
import type { AgentInfo } from '@openclaw-dash/api-client';

const { Text } = Typography;

// Custom node component with glassmorphism style
interface AgentNodeData {
  label: string;
  model: string;
  status: 'active' | 'idle' | 'error';
  type: string;
  emoji?: string;
  isDefault?: boolean;
  [key: string]: unknown;
}

const AgentNode: React.FC<{ data: AgentNodeData }> = ({ data }) => {
  const statusColors = {
    active: '#00c853',
    idle: '#8b8ba3',
    error: '#ff3b30',
  };

  const typeIcons: Record<string, React.ReactNode> = {
    coordinator: <CloudOutlined />,
    coder: <CodeOutlined />,
    research: <SearchOutlined />,
    digest: <FileTextOutlined />,
    default: <RobotOutlined />,
  };

  return (
    <div
      style={{
        background: 'rgba(22, 22, 35, 0.8)',
        backdropFilter: 'blur(var(--blur))',
        WebkitBackdropFilter: 'blur(var(--blur))',
        border: `1px solid ${data.status === 'active' ? 'rgba(0, 200, 83, 0.4)' : 'rgba(255, 255, 255, 0.08)'}`,
        borderRadius: 16,
        padding: '16px 20px',
        minWidth: 180,
        boxShadow: data.status === 'active'
          ? '0 8px 32px rgba(0, 200, 83, 0.15), inset 0 1px 0 rgba(255, 255, 255, 0.05)'
          : '0 8px 32px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
        transition: 'all 0.3s ease',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            background: 'rgba(0, 112, 243, 0.15)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 18,
          }}
        >
          {data.emoji || typeIcons[data.type] || typeIcons.default}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: '#e4e4ec' }}>
            {data.label}
          </div>
          {data.isDefault && (
            <Tag style={{ fontSize: 10, padding: '0 4px', lineHeight: '14px' }}>
              默认
            </Tag>
          )}
        </div>
      </div>
      
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 11, color: '#8b8ba3', fontFamily: 'monospace' }}>
          {data.model}
        </Text>
        <Badge
          status={data.status === 'active' ? 'success' : data.status === 'error' ? 'error' : 'default'}
          text={
            <span style={{ fontSize: 11, color: statusColors[data.status] }}>
              {data.status === 'active' ? '运行中' : data.status === 'error' ? '错误' : '空闲'}
            </span>
          }
        />
      </div>
    </div>
  );
};

const nodeTypes = {
  agent: AgentNode,
};

export const AgentGraph: React.FC = () => {
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<AgentNodeData>>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  // Generate graph layout
  const generateGraph = useCallback((agentList: AgentInfo[]) => {
    const newNodes: Node<AgentNodeData>[] = [];
    const newEdges: Edge[] = [];

    // Find coordinator (main) agent
    const coordinator = agentList.find(a => a.id === 'main' || a.id === 'coordinator');

    // Center position for coordinator
    const centerX = 400;
    const centerY = 200;

    // Add coordinator node
    if (coordinator) {
      newNodes.push({
        id: coordinator.id,
        type: 'agent',
        position: { x: centerX, y: centerY },
        data: {
          label: coordinator.identityName || coordinator.name || coordinator.id,
          model: coordinator.model || 'unknown',
          status: 'active',
          type: 'coordinator',
          emoji: coordinator.identityEmoji,
          isDefault: coordinator.isDefault,
        },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
      });
    }

    // Arrange other agents in a circle or grid around coordinator
    const otherAgents = agentList.filter(a => a.id !== coordinator?.id);
    const radius = 280;
    const angleStep = (2 * Math.PI) / Math.max(otherAgents.length, 1);

    otherAgents.forEach((agent, index) => {
      const angle = angleStep * index - Math.PI / 2; // Start from top
      const x = centerX + radius * Math.cos(angle);
      const y = centerY + radius * Math.sin(angle);

      // Determine agent type based on name/id
      let agentType = 'default';
      const nameLower = (agent.name || agent.id).toLowerCase();
      if (nameLower.includes('coder') || nameLower.includes('code')) agentType = 'coder';
      else if (nameLower.includes('research') || nameLower.includes('search')) agentType = 'research';
      else if (nameLower.includes('digest') || nameLower.includes('summary')) agentType = 'digest';

      newNodes.push({
        id: agent.id,
        type: 'agent',
        position: { x, y },
        data: {
          label: agent.identityName || agent.name || agent.id,
          model: agent.model || 'unknown',
          status: 'idle',
          type: agentType,
          emoji: agent.identityEmoji,
          isDefault: agent.isDefault,
        },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
      });

      // Connect to coordinator
      if (coordinator) {
        newEdges.push({
          id: `${coordinator.id}-${agent.id}`,
          source: coordinator.id,
          target: agent.id,
          type: 'smoothstep',
          animated: true,
          style: {
            stroke: 'rgba(0, 112, 243, 0.5)',
            strokeWidth: 2,
          },
        });
      }
    });

    // Add edges between related agents (e.g., coder -> research)
    const coderAgent = otherAgents.find(a => {
      const name = (a.name || a.id).toLowerCase();
      return name.includes('coder') || name.includes('code');
    });
    const researchAgent = otherAgents.find(a => {
      const name = (a.name || a.id).toLowerCase();
      return name.includes('research') || name.includes('search');
    });

    if (coderAgent && researchAgent) {
      newEdges.push({
        id: `${coderAgent.id}-${researchAgent.id}`,
        source: coderAgent.id,
        target: researchAgent.id,
        type: 'smoothstep',
        animated: false,
        style: {
          stroke: 'rgba(124, 58, 237, 0.4)',
          strokeWidth: 1.5,
          strokeDasharray: '5,5',
        },
      });
    }

    setNodes(newNodes);
    setEdges(newEdges);
  }, [setNodes, setEdges]);

  useEffect(() => {
    getAgents()
      .then(data => {
        setAgents(data);
        generateGraph(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load agents:', err);
        setLoading(false);
      });
  }, [generateGraph]);

  // Stats
  const totalAgents = agents.length;
  const activeAgents = agents.filter(a => a.isDefault).length;
  const modelBreakdown = agents.reduce((acc, a) => {
    const model = a.model || 'unknown';
    acc[model] = (acc[model] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ padding: '0 4px', height: 'calc(100vh - 104px)' }}>
      {/* Header stats */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={6}>
          <GlassCard glow="blue" style={{ padding: 16, textAlign: 'center' }}>
            <ApartmentOutlined style={{ fontSize: 20, color: '#0070f3', marginBottom: 8 }} />
            <div style={{ fontSize: 24, fontWeight: 700 }}>{totalAgents}</div>
            <Text style={{ color: '#8b8ba3', fontSize: 12 }}>总智能体数</Text>
          </GlassCard>
        </Col>
        <Col xs={12} sm={6}>
          <GlassCard glow="green" style={{ padding: 16, textAlign: 'center' }}>
            <RobotOutlined style={{ fontSize: 20, color: '#00c853', marginBottom: 8 }} />
            <div style={{ fontSize: 24, fontWeight: 700 }}>{activeAgents}</div>
            <Text style={{ color: '#8b8ba3', fontSize: 12 }}>默认智能体</Text>
          </GlassCard>
        </Col>
        <Col xs={24} sm={12}>
          <GlassCard style={{ padding: 16 }}>
            <Text style={{ color: '#8b8ba3', fontSize: 12, display: 'block', marginBottom: 8 }}>
              模型分布
            </Text>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {Object.entries(modelBreakdown).map(([model, count]) => (
                <Tag key={model} color="blue" style={{ margin: 0 }}>
                  {model}: {count}
                </Tag>
              ))}
            </div>
          </GlassCard>
        </Col>
      </Row>

      {/* Graph */}
      <GlassCard style={{ height: 'calc(100% - 100px)', padding: 0, overflow: 'hidden' }}>
        {nodes.length === 0 ? (
          <Empty style={{ marginTop: 100 }} description="暂无智能体数据" />
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={nodeTypes}
            fitView
            attributionPosition="bottom-right"
            style={{ background: 'transparent' }}
          >
            <Background
              color="rgba(255, 255, 255, 0.05)"
              gap={20}
              size={1}
            />
            <Controls
              style={{
                background: 'rgba(22, 22, 35, 0.8)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: 8,
              }}
            />
            <MiniMap
              style={{
                background: 'rgba(22, 22, 35, 0.8)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: 8,
              }}
              maskColor="rgba(0, 0, 0, 0.5)"
              nodeColor={(node) => {
                return node.data?.status === 'active' ? '#00c853' : '#0070f3';
              }}
            />
          </ReactFlow>
        )}
      </GlassCard>
    </div>
  );
};
