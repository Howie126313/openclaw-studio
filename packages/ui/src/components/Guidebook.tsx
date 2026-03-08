import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Drawer, Typography, Tag, Collapse, Spin, Divider, Button, Input, message } from 'antd';
import {
  CheckCircleOutlined,
  WarningOutlined,
  CloseCircleOutlined,
  RobotOutlined,
  CloudServerOutlined,
  ThunderboltOutlined,
  SettingOutlined,
  BookOutlined,
  ReloadOutlined,
  CopyOutlined,
} from '@ant-design/icons';

const { Title, Text, Paragraph } = Typography;

interface GuidebookProps {
  open: boolean;
  onClose: () => void;
}

interface StatusData {
  health: any;
  agents: any[];
  models: any;
  system: any;
  doctor: any;
}

const API_BASE = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) || '';

async function fetchJSON<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE}${path}`);
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

const StatusDot: React.FC<{ ok: boolean }> = ({ ok }) => (
  <div
    style={{
      width: 8,
      height: 8,
      borderRadius: '50%',
      background: ok ? '#00c853' : '#ff3b30',
      boxShadow: ok ? '0 0 6px #00c85360' : '0 0 6px #ff3b3060',
      flexShrink: 0,
    }}
  />
);

const SectionCard: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div
    style={{
      background: 'rgba(22, 22, 35, 0.6)',
      border: '1px solid rgba(255,255,255,0.06)',
      borderRadius: 14,
      padding: '18px 20px',
      ...style,
    }}
  >
    {children}
  </div>
);

export const Guidebook: React.FC<GuidebookProps> = ({ open, onClose }) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<StatusData | null>(null);

  const fetchStatus = async () => {
    setLoading(true);
    const [health, agents, models, system, doctor] = await Promise.all([
      fetchJSON<any>('/api/health'),
      fetchJSON<any[]>('/api/agents'),
      fetchJSON<any>('/api/models'),
      fetchJSON<any>('/api/system'),
      fetchJSON<any>('/api/doctor'),
    ]);
    setStatus({ health, agents: agents || [], models, system, doctor });
    setLoading(false);
  };

  useEffect(() => {
    if (open) fetchStatus();
  }, [open]);

  const collapseItems = [
    {
      key: 'status',
      label: (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ThunderboltOutlined style={{ color: '#0070f3' }} />
          <span style={{ fontWeight: 600 }}>{t('guidebook.status')}</span>
          {status?.health?.ok && <Tag color="success" style={{ marginLeft: 'auto', border: 'none', borderRadius: 6 }}>{t('guidebook.normal')}</Tag>}
          {status?.health && !status.health.ok && <Tag color="error" style={{ marginLeft: 'auto', border: 'none', borderRadius: 6 }}>{t('guidebook.abnormal')}</Tag>}
        </div>
      ),
      children: loading ? (
        <div style={{ textAlign: 'center', padding: 24 }}><Spin /></div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Gateway */}
          <SectionCard>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <Text style={{ fontWeight: 600, fontSize: 13 }}>Gateway</Text>
              <StatusDot ok={!!status?.health?.ok} />
            </div>
            <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#8b8ba3' }}>
              <span>{t('guidebook.latency')}: {status?.health?.durationMs || '--'}ms</span>
              <span>{t('guidebook.port')}: 18789</span>
            </div>
          </SectionCard>

          {/* Channels */}
          {status?.health?.channels && Object.entries(status.health.channels).map(([name, ch]: [string, any]) => (
            <SectionCard key={name}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 16 }}>{name === 'telegram' ? '📱' : '💬'}</span>
                  <Text style={{ fontWeight: 600, fontSize: 13 }}>
                    {name.charAt(0).toUpperCase() + name.slice(1)}
                  </Text>
                </div>
                <StatusDot ok={ch.probe?.ok !== false} />
              </div>
              {ch.accounts && (
                <div style={{ fontSize: 12, color: '#8b8ba3' }}>
                  {Object.keys(ch.accounts).length} {t('dashboard.accounts')} · {ch.configured ? t('guidebook.configured') : t('guidebook.notConfigured')}
                </div>
              )}
              {ch.probe?.error && (
                <div style={{ fontSize: 11, color: '#ff9500', marginTop: 4 }}>{ch.probe.error}</div>
              )}
            </SectionCard>
          ))}

          {/* System resources */}
          {status?.system && (
            <SectionCard>
              <Text style={{ fontWeight: 600, fontSize: 13, display: 'block', marginBottom: 10 }}>{t('guidebook.systemResources')}</Text>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', fontSize: 12, color: '#8b8ba3' }}>
                <span>CPU: {status.system.cpuUsage}%</span>
                <span>内存: {status.system.memoryPercent}%</span>
                <span>磁盘: {status.system.diskPercent}%</span>
                <span>运行: {Math.floor(status.system.uptime / 3600)}h</span>
              </div>
            </SectionCard>
          )}
        </div>
      ),
    },
    {
      key: 'agents',
      label: (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <RobotOutlined style={{ color: '#7c3aed' }} />
          <span style={{ fontWeight: 600 }}>{t('guidebook.agents')}</span>
          {status?.agents && (
            <Tag style={{ marginLeft: 'auto', border: 'none', borderRadius: 6, background: 'rgba(124,58,237,0.15)', color: '#a78bfa' }}>
              {status.agents.length}
            </Tag>
          )}
        </div>
      ),
      children: (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {(status?.agents || []).map((agent: any) => (
            <SectionCard key={agent.id}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 20 }}>{agent.identityEmoji || '🤖'}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{agent.identityName || agent.name}</div>
                  <div style={{ fontSize: 11, color: '#8b8ba3', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {agent.model} · {agent.isDefault ? t('common.default') : t('common.backup')}
                  </div>
                </div>
                {agent.isDefault && <Tag color="green" style={{ border: 'none', borderRadius: 6 }}>{t('common.default')}</Tag>}
              </div>
            </SectionCard>
          ))}
        </div>
      ),
    },
    {
      key: 'models',
      label: (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CloudServerOutlined style={{ color: '#0070f3' }} />
          <span style={{ fontWeight: 600 }}>{t('guidebook.models')}</span>
          {status?.models && (
            <Tag style={{ marginLeft: 'auto', border: 'none', borderRadius: 6, background: 'rgba(0,112,243,0.15)', color: '#60a5fa' }}>
              {status.models.count || 0}
            </Tag>
          )}
        </div>
      ),
      children: (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {(status?.models?.models || []).map((m: any) => (
            <SectionCard key={m.key}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{m.name}</div>
                  <div style={{ fontSize: 11, color: '#8b8ba3' }}>
                    {m.key} · {t('guidebook.context')} {(m.contextWindow / 1000).toFixed(0)}k
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {m.tags.includes('default') && <Tag color="blue" style={{ border: 'none', borderRadius: 6, fontSize: 10 }}>{t('common.default')}</Tag>}
                  {m.available ? (
                    <CheckCircleOutlined style={{ color: '#00c853', fontSize: 14 }} />
                  ) : (
                    <WarningOutlined style={{ color: '#ff9500', fontSize: 14 }} />
                  )}
                </div>
              </div>
            </SectionCard>
          ))}
        </div>
      ),
    },
    {
      key: 'diagnostics',
      label: (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <SettingOutlined style={{ color: '#ff9500' }} />
          <span style={{ fontWeight: 600 }}>{t('guidebook.diagnostics')}</span>
        </div>
      ),
      children: (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {(status?.doctor?.issues || []).map((issue: any, i: number) => (
            <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12 }}>
              {issue.level === 'ok' && <CheckCircleOutlined style={{ color: '#00c853', marginTop: 2 }} />}
              {issue.level === 'warn' && <WarningOutlined style={{ color: '#ff9500', marginTop: 2 }} />}
              {issue.level === 'error' && <CloseCircleOutlined style={{ color: '#ff3b30', marginTop: 2 }} />}
              <span style={{ color: issue.level === 'ok' ? '#8b8ba3' : '#e4e4ec' }}>
                {issue.message}
              </span>
            </div>
          ))}
          {(!status?.doctor?.issues || status.doctor.issues.length === 0) && (
            <Text style={{ color: '#8b8ba3', fontSize: 12 }}>{t('guidebook.noDiagnostics')}</Text>
          )}
        </div>
      ),
    },
    {
      key: 'quickstart',
      label: (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <BookOutlined style={{ color: '#00c853' }} />
          <span style={{ fontWeight: 600 }}>{t('guidebook.quickstart')}</span>
        </div>
      ),
      children: (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <GuideSection title={t('guidebook.commonCommands')} items={[
            { cmd: 'openclaw health', descKey: 'guidebook.checkHealth' },
            { cmd: 'openclaw agents list', descKey: 'guidebook.listAgents' },
            { cmd: 'openclaw models list', descKey: 'guidebook.listModels' },
            { cmd: 'openclaw cron list', descKey: 'guidebook.listCron' },
            { cmd: 'openclaw sessions list', descKey: 'guidebook.listSessions' },
          ]} t={t} />
          <GuideSection title={t('guidebook.configPaths')} items={[
            { cmd: '~/.openclaw/openclaw.json', descKey: 'guidebook.mainConfig' },
            { cmd: '~/.openclaw/workspace/', descKey: 'guidebook.workspaceDir' },
            { cmd: '~/.openclaw/workspace/MEMORY.md', descKey: 'guidebook.memoryFile' },
            { cmd: '~/.openclaw/agents/', descKey: 'guidebook.agentsConfigDir' },
          ]} t={t} />
          <GuideSection title={t('guidebook.shortcuts')} items={[
            { cmd: '⌘ K', descKey: 'guidebook.openCmdPalette' },
            { cmd: '⌘ Q', descKey: 'guidebook.quitApp' },
          ]} t={t} />
        </div>
      ),
    },
  ];

  return (
    <Drawer
      title={null}
      placement="right"
      width={420}
      open={open}
      onClose={onClose}
      closable={false}
      styles={{
        body: { padding: 0, background: '#0e0e18' },
        header: { display: 'none' },
        wrapper: {},
      }}
      style={{ background: 'transparent' }}
    >
      <div style={{ padding: '28px 24px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src="/favicon-32x32.png" alt="Openclaw Studio" style={{ width: 24, height: 24, borderRadius: 5 }} />
            <div>
              <Title level={4} style={{ margin: 0, fontSize: 18 }}>{t('guidebook.title')}</Title>
              <Text style={{ color: '#8b8ba3', fontSize: 12 }}>{t('guidebook.subtitle')}</Text>
            </div>
          </div>
          <Button
            type="text"
            icon={<ReloadOutlined spin={loading} />}
            onClick={fetchStatus}
            style={{ color: '#8b8ba3' }}
          />
        </div>
      </div>

      <div style={{ padding: '0 24px 24px', overflowY: 'auto', height: 'calc(100vh - 100px)' }}>
        <Collapse
          ghost
          expandIconPosition="end"
          defaultActiveKey={['status']}
          items={collapseItems}
          style={{ background: 'transparent' }}
        />
      </div>
    </Drawer>
  );
};

const GuideSection: React.FC<{ title: string; items: { cmd: string; descKey: string }[]; t: (k: string) => string }> = ({ title, items, t }) => (
  <div>
    <Text style={{ fontWeight: 600, fontSize: 13, display: 'block', marginBottom: 8 }}>{title}</Text>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {items.map((item, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '8px 12px',
            background: 'rgba(22,22,35,0.6)',
            borderRadius: 10,
            border: '1px solid rgba(255,255,255,0.04)',
          }}
        >
          <code
            style={{
              fontSize: 12,
              fontFamily: 'Menlo, Monaco, monospace',
              color: '#60a5fa',
              background: 'rgba(0,112,243,0.1)',
              padding: '2px 8px',
              borderRadius: 6,
              whiteSpace: 'nowrap',
            }}
          >
            {item.cmd}
          </code>
          <Text style={{ color: '#8b8ba3', fontSize: 11, textAlign: 'right', flexShrink: 1 }}>{t(item.descKey)}</Text>
        </div>
      ))}
    </div>
  </div>
);
