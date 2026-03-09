import React, { useState, useEffect } from 'react';
import { Typography, Row, Col, Table, Tag } from 'antd';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  ResponsiveContainer, Tooltip,
} from 'recharts';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';
import { MetricGauge } from '@openclaw-dash/ui/components/MetricGauge';
import { PageSkeleton } from '@openclaw-dash/ui/components/PageSkeleton';
import { usePolling } from '@openclaw-dash/ui/hooks/usePolling';
import { getSystemMetrics, getProcesses } from '@openclaw-dash/api-client';
import type { ProcessInfo } from '@openclaw-dash/api-client';

const { Title, Text } = Typography;

const MAX_HISTORY = 60;

export const Monitor: React.FC = () => {
  const { data: metrics, loading } = usePolling(getSystemMetrics, 5000);
  const { data: processes } = usePolling(getProcesses, 10000);

  const [cpuHistory, setCpuHistory] = useState<{ time: string; value: number }[]>([]);
  const [memHistory, setMemHistory] = useState<{ time: string; value: number }[]>([]);

  // Accumulate real history
  useEffect(() => {
    if (!metrics) return;
    const now = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setCpuHistory(prev => {
      const next = [...prev, { time: now, value: metrics.cpuUsage }];
      return next.slice(-MAX_HISTORY);
    });
    setMemHistory(prev => {
      const next = [...prev, { time: now, value: metrics.memoryPercent }];
      return next.slice(-MAX_HISTORY);
    });
  }, [metrics]);

  const processColumns = [
    {
      title: '进程',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: ProcessInfo) => (
        <div>
          <div style={{ fontWeight: 500 }}>{name}</div>
          <div style={{ fontSize: 11, color: '#8b8ba3', maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>
            {record.cmdline}
          </div>
        </div>
      ),
    },
    { title: 'PID', dataIndex: 'pid', key: 'pid', width: 80 },
    {
      title: 'CPU',
      dataIndex: 'cpu',
      key: 'cpu',
      width: 80,
      render: (v: number) => (
        <span style={{ color: v > 50 ? '#ff9500' : v > 10 ? '#0070f3' : '#e4e4ec' }}>{v}%</span>
      ),
    },
    { title: '内存', dataIndex: 'mem', key: 'mem', width: 100 },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (s: string) => (
        <Tag
          color={s === 'running' ? 'green' : s === 'sleeping' ? 'blue' : 'orange'}
          style={{ borderRadius: 6, border: 'none' }}
        >
          {s === 'running' ? '运行中' : s === 'sleeping' ? '休眠' : s}
        </Tag>
      ),
    },
  ];

  const formatBytes = (bytes: number) => {
    if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
    return `${(bytes / 1e6).toFixed(1)} MB`;
  };

  if (loading && !metrics) {
    return <PageSkeleton statCards={2} blocks={2} />;
  }

  return (
    <div style={{ padding: '0 4px' }}>
      <Row gutter={[16, 16]}>
        {/* CPU Chart */}
        <Col xs={24} lg={12}>
          <GlassCard style={{ padding: 24 }}>
            <Title level={5} style={{ color: '#e4e4ec', marginBottom: 16 }}>
              CPU 使用率
            </Title>
            <div style={{ marginBottom: 16 }}>
              <MetricGauge label="当前" value={metrics?.cpuUsage || 0} color="#0070f3" />
            </div>
            <div style={{ height: 200 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={cpuHistory}>
                  <defs>
                    <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0070f3" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#0070f3" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#8b8ba3' }} interval="preserveStartEnd" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#8b8ba3' }} />
                  <Tooltip
                    contentStyle={{ background: 'rgba(22,22,35,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }}
                  />
                  <Area type="monotone" dataKey="value" stroke="#0070f3" fill="url(#cpuGrad)" strokeWidth={2} name="CPU %" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
        </Col>

        {/* Memory Chart */}
        <Col xs={24} lg={12}>
          <GlassCard style={{ padding: 24 }}>
            <Title level={5} style={{ color: '#e4e4ec', marginBottom: 16 }}>
              内存使用率
            </Title>
            <div style={{ marginBottom: 16 }}>
              <MetricGauge
                label="当前"
                value={metrics?.memoryPercent || 0}
                color="#7c3aed"
                detail={metrics ? `${formatBytes(metrics.memoryUsed)} / ${formatBytes(metrics.memoryTotal)}` : undefined}
              />
            </div>
            <div style={{ height: 200 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={memHistory}>
                  <defs>
                    <linearGradient id="memGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#7c3aed" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#8b8ba3' }} interval="preserveStartEnd" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#8b8ba3' }} />
                  <Tooltip
                    contentStyle={{ background: 'rgba(22,22,35,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }}
                  />
                  <Area type="monotone" dataKey="value" stroke="#7c3aed" fill="url(#memGrad)" strokeWidth={2} name="内存 %" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
        </Col>
      </Row>

      {/* Process List */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24}>
          <GlassCard style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Title level={5} style={{ color: '#e4e4ec', margin: 0 }}>
                相关进程
              </Title>
              <Text style={{ color: '#8b8ba3', fontSize: 12 }}>
                {processes?.length || 0} 个进程 · 每 10s 刷新
              </Text>
            </div>
            <Table
              columns={processColumns}
              dataSource={(processes || []).map((p, i) => ({ ...p, key: `${p.pid}-${i}` }))}
              pagination={false}
              size="small"
              style={{ background: 'transparent' }}
            />
          </GlassCard>
        </Col>
      </Row>

      {/* System Info */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} sm={8}>
          <GlassCard style={{ padding: 20 }} glow="blue">
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>磁盘使用</Text>
            <div style={{ marginTop: 12 }}>
              <MetricGauge
                label=""
                value={metrics?.diskPercent || 0}
                color="#ff9500"
                detail={metrics ? `${formatBytes(metrics.diskUsed)} / ${formatBytes(metrics.diskTotal)}` : undefined}
              />
            </div>
          </GlassCard>
        </Col>
        <Col xs={24} sm={8}>
          <GlassCard style={{ padding: 20 }} glow="green">
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>系统负载</Text>
            <div style={{ fontSize: 24, fontWeight: 600, marginTop: 8 }}>
              {metrics?.loadAvg?.[0]?.toFixed(2) || '--'}
            </div>
            <Text style={{ color: '#8b8ba3', fontSize: 12 }}>
              1m / 5m / 15m: {metrics?.loadAvg?.map(l => l.toFixed(2)).join(' / ') || '--'}
            </Text>
          </GlassCard>
        </Col>
        <Col xs={24} sm={8}>
          <GlassCard style={{ padding: 20 }} glow="purple">
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>OpenClaw 版本</Text>
            <div style={{ fontSize: 24, fontWeight: 600, marginTop: 8 }}>
              2026.3.1
            </div>
            <Text style={{ color: '#8b8ba3', fontSize: 12 }}>stable channel</Text>
          </GlassCard>
        </Col>
      </Row>
    </div>
  );
};
