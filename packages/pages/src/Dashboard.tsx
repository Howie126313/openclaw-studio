import React, { useMemo, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Row, Col, Typography, Tag, Tooltip, Button } from 'antd';
import {
  DesktopOutlined,
  CloudServerOutlined,
  ClockCircleOutlined,
  RobotOutlined,
  ThunderboltOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  PlusOutlined,
  BarChartOutlined,
} from '@ant-design/icons';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip as RTooltip,
} from 'recharts';
import { ChatPanel } from '@openclaw-dash/ui/components/ChatPanel';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';
import { HealthRing } from '@openclaw-dash/ui/components/HealthRing';
import { MetricGauge } from '@openclaw-dash/ui/components/MetricGauge';
import { ModelFormModal } from '@openclaw-dash/ui/components/ModelFormModal';
import { PageSkeleton } from '@openclaw-dash/ui/components/PageSkeleton';
import { TokenTrendModal } from '@openclaw-dash/ui/components/TokenTrendModal';
import { usePolling } from '@openclaw-dash/ui/hooks/usePolling';
import { useTheme } from '@openclaw-dash/ui/theme/ThemeProvider';
import { getDashboardInit, getSystemMetrics, getHealth, getAgents, getModels, getTokenLog } from '@openclaw-dash/api-client';
import type { SystemMetrics, HealthData, AgentInfo, TokenLogDay, DashboardInitData } from '@openclaw-dash/api-client';

const { Title, Text } = Typography;

const formatBytes = (bytes: number) => {
  if (bytes >= 1e12) return `${(bytes / 1e12).toFixed(1)} TB`;
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  return `${(bytes / 1e3).toFixed(1)} KB`;
};

const formatUptime = (seconds: number, t: (k: string) => string) => {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  return `${days}${t('dashboard.days')} ${hours}${t('dashboard.hours')}`;
};

const formatCtx = (n: number) => `${(n / 1000).toFixed(0)}k`;

// Calculate health score from real data
function calcHealthScore(health: HealthData | null, metrics: SystemMetrics | null): number {
  if (!health) return 0;
  let score = 100;

  // Gateway health
  if (!health.ok) score -= 30;

  // Channel health
  if (health.channels) {
    Object.values(health.channels).forEach((ch) => {
      if (ch.configured && ch.probe && !ch.probe.ok) score -= 10;
    });
  }

  // System resources penalty
  if (metrics) {
    if (metrics.cpuUsage > 80) score -= 10;
    if (metrics.memoryPercent > 85) score -= 10;
    if (metrics.diskPercent > 90) score -= 15;
  }

  return Math.max(0, Math.min(100, score));
}

export const Dashboard: React.FC = () => {
  const { t } = useTranslation();
  const { resolved } = useTheme();
  const isDark = resolved === 'dark';

  // Fast parallel initial load via /api/dashboard-init
  const [initData, setInitData] = useState<DashboardInitData | null>(null);
  const [initLoading, setInitLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    const startedAt = performance.now();
    getDashboardInit()
      .then((d) => {
        if (cancelled) return;
        const durationMs = Math.round(performance.now() - startedAt);
        if (import.meta.env.DEV || (window as { __OPENCLAW_ENV?: string }).__OPENCLAW_ENV === 'desktop') {
          console.info(`[Perf] /api/dashboard-init completed in ${durationMs}ms`);
        }
        setInitData(d);
        setInitLoading(false);
      })
      .catch(() => {
        if (!cancelled) setInitLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Subsequent polling after init
  const { data: metricsPolled } = usePolling(getSystemMetrics, 8000);
  const { data: healthPolled } = usePolling(getHealth, 30000);
  const { data: agentsPolled } = usePolling(getAgents, 30000);
  const { data: modelsPolled } = usePolling(getModels, 60000);

  // Prefer polled data once available, fallback to init data
  const metrics = (metricsPolled || initData?.metrics) as SystemMetrics | null;
  const health = (healthPolled || initData?.health) as HealthData | null;
  const agents = (agentsPolled || initData?.agents) as AgentInfo[] | null;
  const models = (modelsPolled || initData?.models) as any;

  // (ChatPanel is now a floating drawer, rendered at the end of the page)

  const healthScore = useMemo(() => calcHealthScore(health, metrics), [health, metrics]);

  // Build health trend from recent data points (mock for now, could store in localStorage)
  const healthTrend = useMemo(() => {
    const data = [];
    const now = Date.now();
    for (let i = 23; i >= 0; i--) {
      data.push({
        time: new Date(now - i * 3600000).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        score: Math.max(50, healthScore + Math.floor((Math.random() - 0.3) * 15)),
      });
    }
    return data;
  }, [healthScore]);

  if (initLoading && !initData) {
    return <PageSkeleton statCards={4} blocks={3} />;
  }

  return (
    <>
    <div style={{ padding: '0 0 16px' }}>
      {/* Top Stats Row - equal height */}
      <Row gutter={[20, 20]} style={{ marginBottom: 28 }} className="row-stretch">
        <Col xs={24} sm={12} lg={6}>
          <GlassCard glow="blue" style={{ minHeight: 110 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flex: 1 }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <Text style={{ color: '#8b8ba3', fontSize: 13 }}>{t('dashboard.os')}</Text>
                <div style={{ fontSize: 18, fontWeight: 600, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {metrics?.os?.replace('Darwin', 'macOS') || '--'}
                </div>
                <Text style={{ color: '#8b8ba3', fontSize: 12 }}>
                  {metrics?.arch || '--'}
                </Text>
              </div>
              <DesktopOutlined style={{ fontSize: 28, color: '#0070f3', opacity: 0.7, flexShrink: 0 }} />
            </div>
          </GlassCard>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <GlassCard glow="green" style={{ minHeight: 110 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flex: 1 }}>
              <div>
                <Text style={{ color: '#8b8ba3', fontSize: 13 }}>{t('dashboard.gateway')}</Text>
                <div style={{ fontSize: 18, fontWeight: 600, marginTop: 4, color: health?.ok ? '#00c853' : '#ff9500' }}>
                  {health?.ok ? t('dashboard.running') : t('dashboard.checking')}
                </div>
                <Text style={{ color: '#8b8ba3', fontSize: 12 }}>
                  {health?.durationMs ? `${t('dashboard.response')} ${health.durationMs}ms` : 'ws://127.0.0.1:18789'}
                </Text>
              </div>
              <CloudServerOutlined style={{ fontSize: 28, color: '#00c853', opacity: 0.7, flexShrink: 0 }} />
            </div>
          </GlassCard>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <GlassCard glow="purple" style={{ minHeight: 110 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flex: 1 }}>
              <div>
                <Text style={{ color: '#8b8ba3', fontSize: 13 }}>{t('dashboard.agents')}</Text>
                <div style={{ fontSize: 18, fontWeight: 600, marginTop: 4 }}>
                  {agents?.length || 0}{t('dashboard.count')}
                </div>
                <Text style={{ color: '#8b8ba3', fontSize: 12 }}>
                  {agents?.filter((a: AgentInfo) => a.isDefault).length || 0} {t('common.default')} · {(agents?.length || 0)} {t('dashboard.configured')}
                </Text>
              </div>
              <RobotOutlined style={{ fontSize: 28, color: '#7c3aed', opacity: 0.7, flexShrink: 0 }} />
            </div>
          </GlassCard>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <GlassCard glow="orange" style={{ minHeight: 110 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flex: 1 }}>
              <div>
                <Text style={{ color: '#8b8ba3', fontSize: 13 }}>{t('dashboard.uptime')}</Text>
                <div style={{ fontSize: 18, fontWeight: 600, marginTop: 4 }}>
                  {metrics ? formatUptime(metrics.uptime, t) : '--'}
                </div>
                <Text style={{ color: '#8b8ba3', fontSize: 12 }}>
                  {t('dashboard.load')}: {metrics?.loadAvg?.map(l => l.toFixed(2)).join(' / ') || '--'}
                </Text>
              </div>
              <ClockCircleOutlined style={{ fontSize: 28, color: '#ff9500', opacity: 0.7, flexShrink: 0 }} />
            </div>
          </GlassCard>
        </Col>
      </Row>

      {/* Main Content - 3 equal columns, isolated styles */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20, marginBottom: 20 }}>
        {/* System Metrics */}
        <GlassCard style={{ padding: 24 }}>
          <Title level={5} style={{ color: '#e4e4ec', marginBottom: 20 }}>
            <ThunderboltOutlined style={{ marginRight: 8, color: '#0070f3' }} />
            {t('dashboard.systemResources')}
          </Title>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <MetricGauge
              label={t('dashboard.cpuUsage')}
              value={metrics?.cpuUsage || 0}
              color="#0070f3"
            />
            <MetricGauge
              label={t('dashboard.memoryUsage')}
              value={metrics?.memoryPercent || 0}
              color="#7c3aed"
              detail={metrics ? `${formatBytes(metrics.memoryUsed)} / ${formatBytes(metrics.memoryTotal)}` : undefined}
            />
            <MetricGauge
              label={t('dashboard.diskUsage')}
              value={metrics?.diskPercent || 0}
              color="#ff9500"
              detail={metrics ? `${formatBytes(metrics.diskUsed)} / ${formatBytes(metrics.diskTotal)}` : undefined}
            />
          </div>
        </GlassCard>

        {/* Health Score & Trend */}
        <GlassCard style={{ padding: 24, display: 'flex', flexDirection: 'column' }}>
          <Title level={5} style={{ color: '#e4e4ec', marginBottom: 16 }}>
            <CheckCircleOutlined style={{ marginRight: 8, color: '#00c853' }} />
            {t('dashboard.systemHealth')}
          </Title>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
            <HealthRing score={healthScore} size={120} />
          </div>
          <div style={{ flex: 1, minHeight: 100 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={healthTrend}>
                <defs>
                  <linearGradient id="healthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00c853" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#00c853" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis dataKey="time" tick={{ fontSize: 9, fill: '#8b8ba3' }} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: '#8b8ba3' }} tickLine={false} axisLine={false} width={28} />
                <RTooltip
                  contentStyle={{ background: 'rgba(22,22,35,0.9)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }}
                  labelStyle={{ color: '#8b8ba3' }}
                />
                <Area type="monotone" dataKey="score" stroke="#00c853" fill="url(#healthGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        {/* Agent Org Chart */}
        <GlassCard style={{ padding: 24 }}>
          <Title level={5} style={{ color: '#e4e4ec', marginBottom: 16 }}>
            <RobotOutlined style={{ marginRight: 8, color: '#7c3aed' }} />
            {t('dashboard.agentArch')}
          </Title>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(agents || []).map((agent: AgentInfo) => (
              <div
                key={agent.id}
                className="glass-card"
                style={{
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderRadius: 12,
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span style={{ fontSize: 22, flexShrink: 0 }}>{agent.identityEmoji || '🤖'}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{agent.identityName || agent.name}</div>
                    <div style={{ fontSize: 11, color: '#8b8ba3', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{agent.model?.split('/').pop()}</div>
                  </div>
                </div>
                <Tag
                  color={agent.isDefault ? 'green' : 'default'}
                  style={{ borderRadius: 8, border: 'none', flexShrink: 0, marginLeft: 8 }}
                >
                  {agent.isDefault ? t('common.default') : t('common.backup')}
                </Tag>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* Model Token Usage + Channel Status - same row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 20 }}>
        <ModelTokenSection models={models} />

        {/* Channel Status */}
        <GlassCard style={{ padding: 24, width: 240 }}>
          <Title level={5} style={{ color: '#e4e4ec', marginBottom: 12 }}>
            📡 {t('dashboard.channels')}
          </Title>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {health?.channels && Object.entries(health.channels).map(([name, ch]) => {
              const accountCount = ch.accounts ? Object.keys(ch.accounts).length : 0;
              const allOk = ch.probe?.ok !== false;
              return (
                <div key={name} className="glass-card" style={{ padding: '12px 14px', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 20 }}>{name === 'telegram' ? '📱' : '💬'}</span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{name.charAt(0).toUpperCase() + name.slice(1)}</div>
                      <div style={{ fontSize: 10, color: '#8b8ba3' }}>
                        {accountCount > 0 ? `${accountCount} ${t('dashboard.accounts')}` : t('guidebook.configured')}
                      </div>
                    </div>
                  </div>
                  <Tooltip title={allOk ? t('dashboard.runningNormal') : (ch.probe?.error || t('dashboard.abnormal'))}>
                    {allOk ? (
                      <CheckCircleOutlined style={{ fontSize: 16, color: '#00c853' }} />
                    ) : (
                      <WarningOutlined style={{ fontSize: 16, color: '#ff9500' }} />
                    )}
                  </Tooltip>
                </div>
              );
            })}
          </div>
        </GlassCard>
      </div>
    </div>
    <ChatPanel isDark={isDark} />
    </>
  );
};

function formatTokens(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return `${n}`;
}

const ModelTokenSection: React.FC<{ models: any }> = ({ models }) => {
  const { t } = useTranslation();
  const [tokenData, setTokenData] = useState<TokenLogDay | null>(null);
  const [trendOpen, setTrendOpen] = useState(false);
  const [trendModel, setTrendModel] = useState<string | undefined>();
  const [addModelOpen, setAddModelOpen] = useState(false);

  useEffect(() => {
    const fetchTokens = () => {
      getTokenLog('today')
        .then(data => setTokenData(data as TokenLogDay))
        .catch(() => {});
    };
    fetchTokens();
    const timer = setInterval(fetchTokens, 30000);
    return () => clearInterval(timer);
  }, []);

  const handleModelClick = (modelKey: string) => {
    setTrendModel(modelKey);
    setTrendOpen(true);
  };

  return (
    <>
      <GlassCard style={{ padding: 24, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <Title level={5} style={{ color: '#e4e4ec', margin: 0 }}>
            <CloudServerOutlined style={{ marginRight: 8, color: '#0070f3' }} />
            {t('dashboard.modelTodayToken')}
          </Title>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button
              type="text" size="small" icon={<BarChartOutlined />}
              onClick={() => { setTrendModel(undefined); setTrendOpen(true); }}
              style={{ color: '#60a5fa', borderRadius: 6 }}
            >
              {t('dashboard.trend')}
            </Button>
            <Button
              type="text" size="small" icon={<PlusOutlined />}
              onClick={() => setAddModelOpen(true)}
              style={{ color: '#8b8ba3', borderRadius: 6 }}
            />
          </div>
        </div>
        <div className="scroll-wrapper">
          <div className="scroll-panel" style={{ paddingBottom: 4 }}>
            {(models?.models || []).map((model: any) => {
              const alias = model.tags?.find((t: string) => t.startsWith('alias:'))?.replace('alias:', '') || '';
              const isDefault = model.tags?.includes('default');
              const modelTokens = tokenData?.models?.[model.key]?.tokens || 0;
              return (
                <div
                  key={model.key}
                  className="glass-card"
                  style={{
                    flex: '0 0 auto', width: 200, padding: '14px 16px',
                    borderRadius: 14, scrollSnapAlign: 'start', cursor: 'pointer',
                    transition: 'transform 0.15s',
                  }}
                  onClick={() => handleModelClick(model.key)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontWeight: 600, fontSize: 13 }}>{model.name}</span>
                    {isDefault && (
                      <Tag color="blue" style={{ borderRadius: 6, border: 'none', fontSize: 10, flexShrink: 0 }}>{t('common.default')}</Tag>
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: '#8b8ba3', marginBottom: 10 }}>
                    {alias ? `${alias} · ` : ''}{formatCtx(model.contextWindow)}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <span style={{ fontSize: 22, fontWeight: 700, color: isDefault ? '#0070f3' : '#7c3aed' }}>
                      {formatTokens(modelTokens)}
                    </span>
                    <span style={{ fontSize: 11, color: '#5b5b73' }}>tokens</span>
                  </div>
                  <div style={{
                    height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.06)',
                    marginTop: 8, overflow: 'hidden',
                  }}>
                    <div style={{
                      height: '100%', borderRadius: 2,
                      width: `${Math.min(100, (modelTokens / 100000) * 100)}%`,
                      background: isDefault ? '#0070f3' : '#7c3aed',
                      transition: 'width 0.8s ease',
                    }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </GlassCard>
      <TokenTrendModal open={trendOpen} onClose={() => setTrendOpen(false)} modelKey={trendModel} />
      <ModelFormModal open={addModelOpen} onClose={() => setAddModelOpen(false)} onSuccess={() => setAddModelOpen(false)} mode="add" initialData={null} />
    </>
  );
};
