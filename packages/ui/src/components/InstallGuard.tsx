import React, { useEffect, useState } from 'react';
import { Modal, Button, Typography, Spin } from 'antd';
import {
  DownloadOutlined,
  CheckCircleOutlined,
  LoadingOutlined,
  DesktopOutlined,
  CloudDownloadOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';

const { Title, Text, Paragraph } = Typography;

interface InstallGuardProps {
  children: React.ReactNode;
}

const API_BASE = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) || '';
const isDesktop = typeof window !== 'undefined' && (
  (window as any).__OPENCLAW_ENV === 'desktop' ||
  window.location.port === '15180'
);

export const InstallGuard: React.FC<InstallGuardProps> = ({ children }) => {
  const [status, setStatus] = useState<{ installed: boolean; version?: string } | null>(null);
  const [installing, setInstalling] = useState(false);
  const [installResult, setInstallResult] = useState<{ ok: boolean; log?: string } | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/openclaw-status`)
      .then(r => r.json())
      .then(data => { if (!cancelled) setStatus(data); })
      .catch(() => { if (!cancelled) setStatus({ installed: false }); });
    return () => { cancelled = true; };
  }, []);

  if (status === null || status.installed || dismissed) return <>{children}</>;

  const handleInstall = async () => {
    setInstalling(true);
    try {
      const res = await fetch(`${API_BASE}/api/openclaw-install`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const data = await res.json();
      setInstallResult(data);
      if (data.ok) {
        setStatus({ installed: true, version: 'latest' });
      }
    } catch (e: any) {
      setInstallResult({ ok: false, log: e.message });
    } finally {
      setInstalling(false);
    }
  };

  return (
    <>
      {children}
      <Modal
        open
        closable
        onCancel={() => setDismissed(true)}
        footer={null}
        width={520}
        centered
        style={{
          background: '#0e0e18',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 20,
          overflow: 'hidden',
        }}
        styles={{
          body: { background: '#0e0e18' },
          mask: { backdropFilter: 'blur(8px)', background: 'rgba(0,0,0,0.7)' },
        }}
      >
        <div style={{ textAlign: 'center', padding: '24px 12px' }}>
          <img src="/favicon-48x48.png" alt="Openclaw Studio" style={{ width: 56, height: 56, marginBottom: 16, borderRadius: 12 }} />
          <Title level={3} style={{ color: '#e4e4ec', margin: '0 0 8px' }}>
            未检测到 OpenClaw CLI
          </Title>
          <Paragraph style={{ color: '#8b8ba3', fontSize: 14, marginBottom: 24 }}>
            OpenClaw Studio 需要 OpenClaw CLI 来提供完整功能。
          </Paragraph>

          {isDesktop ? (
            <div>
              {!installResult && !installing && (
                <Button
                  type="primary"
                  size="large"
                  icon={<DownloadOutlined />}
                  onClick={handleInstall}
                  style={{
                    height: 48, borderRadius: 12, fontSize: 16,
                    background: 'linear-gradient(135deg, #0070f3 0%, #7c3aed 100%)',
                    border: 'none', fontWeight: 600, padding: '0 32px',
                  }}
                >
                  一键安装 OpenClaw
                </Button>
              )}

              {installing && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
                  <Spin indicator={<LoadingOutlined style={{ fontSize: 32, color: '#0070f3' }} spin />} />
                  <Text style={{ color: '#8b8ba3' }}>正在安装 openclaw@latest ...</Text>
                  <Text style={{ color: '#5b5b73', fontSize: 12 }}>npm install -g openclaw@latest</Text>
                </div>
              )}

              {installResult && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                  {installResult.ok ? (
                    <>
                      <CheckCircleOutlined style={{ fontSize: 40, color: '#00c853' }} />
                      <Text style={{ color: '#00c853', fontWeight: 600 }}>安装成功！</Text>
                    </>
                  ) : (
                    <>
                      <ExclamationCircleOutlined style={{ fontSize: 40, color: '#ff3b30' }} />
                      <Text style={{ color: '#ff3b30', fontWeight: 600 }}>安装失败</Text>
                    </>
                  )}
                  {installResult.log && (
                    <pre style={{
                      background: 'rgba(255,255,255,0.04)', borderRadius: 10, padding: 12,
                      fontSize: 11, color: '#8b8ba3', maxHeight: 160, overflow: 'auto',
                      width: '100%', textAlign: 'left', border: '1px solid rgba(255,255,255,0.06)',
                    }}>
                      {installResult.log}
                    </pre>
                  )}
                </div>
              )}

              <div style={{ marginTop: 20 }}>
                <Text style={{ color: '#5b5b73', fontSize: 12 }}>
                  或手动安装：<code style={{ color: '#60a5fa' }}>npm install -g openclaw@latest</code>
                </Text>
              </div>
            </div>
          ) : (
            <div>
              <div style={{
                background: 'rgba(0,112,243,0.08)', borderRadius: 14, padding: 20,
                border: '1px solid rgba(0,112,243,0.15)', marginBottom: 16,
              }}>
                <DesktopOutlined style={{ fontSize: 28, color: '#0070f3', marginBottom: 8 }} />
                <div style={{ color: '#e4e4ec', fontWeight: 600, marginBottom: 4 }}>
                  下载桌面版获得完整体验
                </div>
                <div style={{ color: '#8b8ba3', fontSize: 12, marginBottom: 12 }}>
                  桌面版支持一键安装、终端、模型管理等全部功能
                </div>
                <Button
                  type="primary"
                  icon={<CloudDownloadOutlined />}
                  style={{
                    borderRadius: 10, background: '#0070f3', border: 'none', fontWeight: 600,
                  }}
                  href="https://github.com/nicepkg/openclaw-studio/releases"
                  target="_blank"
                >
                  下载 OpenClaw Studio
                </Button>
              </div>
              <Text style={{ color: '#5b5b73', fontSize: 12 }}>
                Web 版功能受限，部分功能需要安装 OpenClaw CLI
              </Text>
            </div>
          )}

          <div style={{ marginTop: 20 }}>
            <Button type="link" onClick={() => setDismissed(true)} style={{ color: '#5b5b73' }}>
              暂时跳过
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};
