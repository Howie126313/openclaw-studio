import React, { useMemo } from 'react';
import { Typography, Row, Col, Table, Empty } from 'antd';
import {
  DollarOutlined, BarChartOutlined, ThunderboltOutlined,
  TeamOutlined, RiseOutlined, CalendarOutlined
} from '@ant-design/icons';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer,
  Tooltip, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';
import { PageSkeleton } from '@openclaw-dash/ui/components/PageSkeleton';
import { usePolling } from '@openclaw-dash/ui/hooks/usePolling';
import { getUsage } from '@openclaw-dash/api-client';

const { Title, Text } = Typography;
const COLORS = ['#0070f3', '#7c3aed', '#00c853', '#ff9500', '#ff3b30', '#06b6d4', '#f59e0b', '#ec4899'];

export const Usage: React.FC = () => {
  const { data, loading } = usePolling(getUsage, 30000);

  const summary = data?.summary;
  const byModel = data?.byModel || [];
  const byDate = data?.byDate || [];

  // Calculate percentages for pie chart
  const pieData = useMemo(() => {
    const total = byModel.reduce((sum, m) => sum + m.tokens, 0);
    return byModel.map(m => ({
      ...m,
      percent: total > 0 ? (m.tokens / total) * 100 : 0,
    }));
  }, [byModel]);

  const columns = [
    {
      title: '模型',
      dataIndex: 'model',
      key: 'model',
      render: (v: string) => (
        <Text style={{ fontFamily: 'monospace', fontWeight: 500 }}>
          {v === 'unknown' ? '未指定' : v}
        </Text>
      ),
    },
    {
      title: '会话数',
      dataIndex: 'sessions',
      key: 'sessions',
      sorter: (a: { sessions: number }, b: { sessions: number }) => a.sessions - b.sessions,
    },
    {
      title: 'Token 消耗',
      dataIndex: 'tokens',
      key: 'tokens',
      sorter: (a: { tokens: number }, b: { tokens: number }) => a.tokens - b.tokens,
      render: (v: number) => v.toLocaleString(),
    },
    {
      title: '预估费用',
      dataIndex: 'cost',
      key: 'cost',
      sorter: (a: { cost: number }, b: { cost: number }) => a.cost - b.cost,
      render: (v: number) => `$${v.toFixed(3)}`,
    },
  ];

  if (loading && !data) {
    return <PageSkeleton statCards={4} blocks={2} />;
  }

  return (
    <div style={{ padding: '0 4px' }}>
      {/* Summary Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={6}>
          <GlassCard glow="blue" style={{ padding: 20, textAlign: 'center' }}>
            <ThunderboltOutlined style={{ fontSize: 24, color: '#0070f3', marginBottom: 8 }} />
            <div style={{ fontSize: 28, fontWeight: 700 }}>
              {summary?.totalTokens?.toLocaleString() || '--'}
            </div>
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>总 Token 消耗</Text>
          </GlassCard>
        </Col>
        <Col xs={12} sm={6}>
          <GlassCard glow="green" style={{ padding: 20, textAlign: 'center' }}>
            <DollarOutlined style={{ fontSize: 24, color: '#00c853', marginBottom: 8 }} />
            <div style={{ fontSize: 28, fontWeight: 700 }}>
              ${summary?.totalCost?.toFixed(2) || '--'}
            </div>
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>预估总费用</Text>
          </GlassCard>
        </Col>
        <Col xs={12} sm={6}>
          <GlassCard glow="purple" style={{ padding: 20, textAlign: 'center' }}>
            <TeamOutlined style={{ fontSize: 24, color: '#7c3aed', marginBottom: 8 }} />
            <div style={{ fontSize: 28, fontWeight: 700 }}>
              {summary?.activeSessions || '--'}
            </div>
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>活跃会话数</Text>
          </GlassCard>
        </Col>
        <Col xs={12} sm={6}>
          <GlassCard glow="orange" style={{ padding: 20, textAlign: 'center' }}>
            <BarChartOutlined style={{ fontSize: 24, color: '#ff9500', marginBottom: 8 }} />
            <div style={{ fontSize: 28, fontWeight: 700 }}>
              {summary?.avgTokensPerSession?.toLocaleString() || '--'}
            </div>
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>平均每会话</Text>
          </GlassCard>
        </Col>
      </Row>

      {/* Charts */}
      <Row gutter={[16, 16]}>
        {/* Token by Model - Bar Chart */}
        <Col xs={24} lg={12}>
          <GlassCard style={{ padding: 24 }}>
            <Title level={5} style={{ color: '#e4e4ec', marginBottom: 16 }}>
              <BarChartOutlined style={{ marginRight: 8 }} />
              按模型统计 Token 消耗
            </Title>
            {byModel.length === 0 ? (
              <Empty />
            ) : (
              <div style={{ height: 280 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byModel}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis
                      dataKey="model"
                      tick={{ fontSize: 12, fill: '#8b8ba3' }}
                      interval={0}
                      angle={-30}
                      textAnchor="end"
                      height={60}
                    />
                    <YAxis tick={{ fontSize: 12, fill: '#8b8ba3' }} />
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(22,22,35,0.95)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: 8,
                      }}
                    />
                    <Bar dataKey="tokens" name="Token 数" radius={[6, 6, 0, 0]}>
                      {byModel.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </GlassCard>
        </Col>

        {/* Model Distribution - Pie Chart */}
        <Col xs={24} lg={12}>
          <GlassCard style={{ padding: 24 }}>
            <Title level={5} style={{ color: '#e4e4ec', marginBottom: 16 }}>
              <RiseOutlined style={{ marginRight: 8 }} />
              模型使用占比
            </Title>
            {pieData.length === 0 ? (
              <Empty />
            ) : (
              <div style={{ height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="tokens"
                      nameKey="model"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={4}
                      label={({ model, percent }) =>
                        `${model === 'unknown' ? '未指定' : model} ${(percent * 100).toFixed(0)}%`
                      }
                    >
                      {pieData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(22,22,35,0.95)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: 8,
                      }}
                      formatter={(value: number, name: string, props: { payload?: { sessions: number; cost: number } }) => [
                        `${value.toLocaleString()} tokens (${props.payload?.sessions ?? 0} 会话, $${(props.payload?.cost ?? 0).toFixed(3)})`,
                        name,
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </GlassCard>
        </Col>
      </Row>

      {/* Trend Chart */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24}>
          <GlassCard style={{ padding: 24 }}>
            <Title level={5} style={{ color: '#e4e4ec', marginBottom: 16 }}>
              <CalendarOutlined style={{ marginRight: 8 }} />
              费用趋势 (按日期)
            </Title>
            {byDate.length === 0 ? (
              <Empty />
            ) : (
              <div style={{ height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={byDate}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 12, fill: '#8b8ba3' }}
                      tickFormatter={(value) => {
                        const d = new Date(value);
                        return `${d.getMonth() + 1}/${d.getDate()}`;
                      }}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#8b8ba3' }}
                      tickFormatter={(value) => `$${value.toFixed(2)}`}
                    />
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(22,22,35,0.95)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: 8,
                      }}
                      formatter={(value: number, name: string) => {
                        if (name === 'cost') return [`$${value.toFixed(3)}`, '费用'];
                        return [value, name];
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="cost"
                      stroke="#0070f3"
                      fill="rgba(0,112,243,0.3)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </GlassCard>
        </Col>
      </Row>

      {/* Detail Table */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24}>
          <GlassCard style={{ padding: 24 }}>
            <Title level={5} style={{ color: '#e4e4ec', marginBottom: 16 }}>
              详细数据
            </Title>
            <Table
              columns={columns}
              dataSource={byModel.map((a, i) => ({ ...a, key: i }))}
              pagination={{ pageSize: 10 }}
              size="small"
            />
          </GlassCard>
        </Col>
      </Row>
    </div>
  );
};
