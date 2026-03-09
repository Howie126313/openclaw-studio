import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Modal, Button, Tag, Spin, Typography, Badge } from 'antd';
import {
  CloudSyncOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ArrowUpOutlined,
} from '@ant-design/icons';

const { Text } = Typography;

const API_BASE = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) || '';
const POLL_INTERVAL = 10800000;

interface UpdateStatusResponse {
  currentVersion?: string;
  availability: {
    available: boolean;
    hasRegistryUpdate: boolean;
    latestVersion: string;
  };
  channel: { value: string; label: string };
  update: Record<string, unknown>;
}

interface UpdateResult {
  ok: boolean;
  oldVersion?: string;
  newVersion?: string;
  error?: string;
  restored?: boolean;
}

interface UpdateIndicatorProps {
  currentVersion?: string;
}

type Phase = 'idle' | 'updating' | 'done';

const channelColor: Record<string, string> = {
  stable: '#00c853',
  beta: '#ff9500',
  dev: '#7c3aed',
};

export const UpdateIndicator: React.FC<UpdateIndicatorProps> = ({ currentVersion: propVersion }) => {
  const [status, setStatus] = useState<UpdateStatusResponse | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<UpdateResult | null>(null);
  const mountedRef = useRef(true);

  const checkUpdate = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/update-status`);
      const data: UpdateStatusResponse = await res.json();
      if (mountedRef.current) setStatus(data);
    } catch {
      /* silently ignore */
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    checkUpdate();
    const timer = setInterval(checkUpdate, POLL_INTERVAL);
    return () => {
      mountedRef.current = false;
      clearInterval(timer);
    };
  }, [checkUpdate]);

  const displayVersion = status?.currentVersion ?? propVersion ?? '…';
  const available = status?.availability?.available ?? false;
  const latestVersion = status?.availability?.latestVersion;
  const channel = status?.channel;

  const performUpdate = async () => {
    setPhase('updating');
    setResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/update-perform`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      const data: UpdateResult = await res.json();
      if (mountedRef.current) {
        setResult(data);
        setPhase('done');
        if (data.ok) checkUpdate();
      }
    } catch (e) {
      if (mountedRef.current) {
        setResult({ ok: false, error: e instanceof Error ? e.message : '网络错误' });
        setPhase('done');
      }
    }
  };

  const handleClose = () => {
    if (phase === 'updating') return;
    setModalOpen(false);
    if (phase === 'done') {
      setPhase('idle');
      setResult(null);
      checkUpdate();
    }
  };

  return (
    <>
      <Badge dot={available} offset={[-2, 2]} color="#0070f3">
        <span
          onClick={() => setModalOpen(true)}
          style={{
            cursor: 'pointer',
            color: 'var(--text-secondary)',
            fontSize: 12,
            transition: 'color 0.2s',
            userSelect: 'none',
          }}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--text-primary)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-secondary)')}
        >
          v{displayVersion}
        </span>
      </Badge>

      <Modal
        open={modalOpen}
        onCancel={handleClose}
        footer={null}
        centered
        width={420}
        title={null}
        destroyOnClose
        maskClosable={phase !== 'updating'}
        closable={phase !== 'updating'}
        style={{
          background: '#0e0e18',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 20,
          overflow: 'hidden',
        }}
        styles={{
          body: { background: '#0e0e18' },
          header: { display: 'none' },
        }}
      >
        <div style={{ padding: '4px 0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
            <CloudSyncOutlined style={{ fontSize: 20, color: '#0070f3' }} />
            <Text strong style={{ fontSize: 18, color: 'var(--text-primary)' }}>
              系统更新
            </Text>
          </div>

          {phase === 'idle' && (
            <>
              <div
                style={{
                  background: 'rgba(22,22,35,0.6)',
                  borderRadius: 14,
                  padding: '18px 20px',
                  border: '1px solid rgba(255,255,255,0.06)',
                  marginBottom: 16,
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <div>
                    <Text style={{ color: 'var(--text-secondary)', fontSize: 12 }}>当前版本</Text>
                    <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>
                      {displayVersion}
                    </div>
                  </div>
                  <div>
                    <Text style={{ color: 'var(--text-secondary)', fontSize: 12 }}>最新版本</Text>
                    <div style={{ fontSize: 20, fontWeight: 700, color: available ? '#0070f3' : 'var(--text-primary)', marginTop: 4 }}>
                      {latestVersion ?? '—'}
                      {available && (
                        <ArrowUpOutlined style={{ fontSize: 14, marginLeft: 6, color: '#00c853' }} />
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {channel && (
                <div style={{ marginBottom: 20 }}>
                  <Text style={{ color: 'var(--text-secondary)', fontSize: 12, marginRight: 8 }}>
                    更新通道
                  </Text>
                  <Tag
                    color={channelColor[channel.value] || '#5b5b73'}
                    style={{ borderRadius: 6, border: 'none' }}
                  >
                    {channel.label}
                  </Tag>
                </div>
              )}

              {available ? (
                <Button
                  type="primary"
                  block
                  size="large"
                  onClick={performUpdate}
                  style={{
                    borderRadius: 12,
                    height: 44,
                    fontWeight: 600,
                    background: 'linear-gradient(135deg, #0070f3, #7c3aed)',
                    border: 'none',
                  }}
                >
                  立即更新
                </Button>
              ) : (
                <div style={{ textAlign: 'center', padding: '8px 0', color: 'var(--text-secondary)' }}>
                  <CheckCircleOutlined style={{ color: '#00c853', marginRight: 6 }} />
                  已是最新版本
                </div>
              )}
            </>
          )}

          {phase === 'updating' && (
            <div style={{ textAlign: 'center', padding: '32px 0' }}>
              <Spin size="large" />
              <div style={{ marginTop: 16, color: 'var(--text-secondary)', fontSize: 14 }}>
                正在更新，请勿关闭…
              </div>
            </div>
          )}

          {phase === 'done' && result && (
            <div
              style={{
                background: 'rgba(22,22,35,0.6)',
                borderRadius: 14,
                padding: '24px 20px',
                border: `1px solid ${result.ok ? 'rgba(0,200,83,0.2)' : 'rgba(255,59,48,0.2)'}`,
                textAlign: 'center',
              }}
            >
              {result.ok ? (
                <>
                  <CheckCircleOutlined style={{ fontSize: 36, color: '#00c853' }} />
                  <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', marginTop: 12 }}>
                    更新成功
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 6 }}>
                    {result.oldVersion} → {result.newVersion}
                  </div>
                </>
              ) : (
                <>
                  <CloseCircleOutlined style={{ fontSize: 36, color: '#ff3b30' }} />
                  <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', marginTop: 12 }}>
                    更新失败
                  </div>
                  {result.error && (
                    <div style={{ color: '#ff3b30', fontSize: 13, marginTop: 6, wordBreak: 'break-word' }}>
                      {result.error}
                    </div>
                  )}
                  {result.restored && (
                    <div style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 8 }}>
                      已自动还原至先前版本
                    </div>
                  )}
                </>
              )}

              <Button
                block
                size="large"
                onClick={handleClose}
                style={{
                  marginTop: 20,
                  borderRadius: 12,
                  height: 42,
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  color: 'var(--text-primary)',
                }}
              >
                关闭
              </Button>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
};
