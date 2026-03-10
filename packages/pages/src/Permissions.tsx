import React, { useState } from 'react';
import { Typography, Button, Tag, Tooltip, Spin, Empty, Modal, message, Row, Col } from 'antd';
import {
  SafetyCertificateOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  QuestionCircleOutlined,
  SettingOutlined,
  ReloadOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';
import { usePolling } from '@openclaw-dash/ui/hooks/usePolling';
import { useTheme } from '@openclaw-dash/ui/theme/ThemeProvider';
import { getPermissions, openSystemSettings, revokePermission } from '@openclaw-dash/api-client';
import type { PermissionInfo } from '@openclaw-dash/api-client';

const { Title, Text } = Typography;

const CATEGORY_LABELS: Record<string, { label: string; icon: string }> = {
  system: { label: '系统', icon: '⚙️' },
  media: { label: '媒体', icon: '🎬' },
  storage: { label: '存储', icon: '💾' },
  data: { label: '数据', icon: '📊' },
};

const STATUS_CONFIG = {
  granted: { color: '#00c853', label: '已授权', icon: <CheckCircleOutlined /> },
  denied: { color: '#ff4d4f', label: '已拒绝', icon: <CloseCircleOutlined /> },
  unknown: { color: '#8b8ba3', label: '未知', icon: <QuestionCircleOutlined /> },
};

export const Permissions: React.FC = () => {
  const { resolved } = useTheme();
  const isDark = resolved === 'dark';
  const { data: permsData, loading, refresh } = usePolling(getPermissions, 30000);
  const [revoking, setRevoking] = useState<string | null>(null);

  const textPrimary = isDark ? '#e4e4ec' : '#1a1a2e';
  const textSecondary = isDark ? '#8b8ba3' : '#6b6b80';

  const handleOpenSettings = async (perm: PermissionInfo) => {
    try {
      await openSystemSettings(perm.settingsUrl);
    } catch {
      message.error('无法打开系统设置');
    }
  };

  const handleRevoke = (perm: PermissionInfo) => {
    Modal.confirm({
      title: `撤销权限: ${perm.nameCn || perm.name}`,
      icon: <ExclamationCircleOutlined style={{ color: '#ff9500' }} />,
      content: (
        <div>
          <p>确定要撤销此权限吗？这可能影响 OpenClaw 的部分功能。</p>
          {perm.clients.filter(c => c.granted).length > 0 && (
            <div style={{ fontSize: 12, color: '#8b8ba3', marginTop: 8 }}>
              已授权应用：{perm.clients.filter(c => c.granted).map(c => c.client.split('/').pop()).join('、')}
            </div>
          )}
        </div>
      ),
      okText: '撤销',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: async () => {
        setRevoking(perm.service);
        try {
          const result = await revokePermission(perm.service);
          if (result.ok) {
            message.success(`已撤销权限: ${perm.nameCn || perm.name}`);
            refresh();
          } else {
            message.error(result.error || '撤销失败');
          }
        } catch {
          message.error('操作失败');
        } finally {
          setRevoking(null);
        }
      },
    });
  };

  // Group permissions by category
  const grouped = React.useMemo(() => {
    if (!permsData?.permissions) return {};
    return permsData.permissions.reduce<Record<string, PermissionInfo[]>>((acc, p) => {
      const cat = p.category || 'system';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(p);
      return acc;
    }, {});
  }, [permsData]);

  const grantedCount = permsData?.permissions.filter(p => p.status === 'granted').length || 0;
  const totalCount = permsData?.permissions.length || 0;

  return (
    <div style={{ padding: '0 4px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <SafetyCertificateOutlined style={{ fontSize: 24, color: '#0070f3' }} />
          <div>
            <Title level={4} style={{ margin: 0, color: textPrimary }}>权限管理</Title>
            <Text style={{ fontSize: 13, color: textSecondary }}>
              {permsData ? `${grantedCount} / ${totalCount} 项权限已授权 · ${permsData.platform === 'macos' ? 'macOS' : 'Windows'}` : '检测系统权限...'}
            </Text>
          </div>
        </div>
        <Button
          type="text"
          icon={<ReloadOutlined spin={loading} />}
          onClick={refresh}
          style={{ color: textSecondary }}
        >
          刷新
        </Button>
      </div>

      {loading && !permsData ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
          <Spin size="large" tip="检测权限中..." />
        </div>
      ) : !permsData || permsData.permissions.length === 0 ? (
        <GlassCard>
          <Empty
            description="无法获取权限信息"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        </GlassCard>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Summary Card */}
          <Row gutter={[16, 16]}>
            {['granted', 'denied', 'unknown'].map(status => {
              const count = permsData.permissions.filter(p => p.status === status).length;
              const cfg = STATUS_CONFIG[status as keyof typeof STATUS_CONFIG];
              return (
                <Col xs={8} key={status}>
                  <GlassCard style={{ padding: '18px 20px', textAlign: 'center' }}>
                    <div style={{ fontSize: 28, fontWeight: 700, color: cfg.color }}>{count}</div>
                    <div style={{ fontSize: 13, color: textSecondary, marginTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                      <span style={{ color: cfg.color }}>{cfg.icon}</span>
                      {cfg.label}
                    </div>
                  </GlassCard>
                </Col>
              );
            })}
          </Row>

          {/* Permissions by Category */}
          {Object.entries(grouped).map(([cat, perms]) => {
            const catInfo = CATEGORY_LABELS[cat] || { label: cat, icon: '🔒' };
            return (
              <div key={cat}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <span style={{ fontSize: 16 }}>{catInfo.icon}</span>
                  <Text style={{ fontSize: 14, fontWeight: 600, color: textPrimary }}>{catInfo.label}权限</Text>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 12 }}>
                  {perms.map(perm => {
                    const cfg = STATUS_CONFIG[perm.status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.unknown;
                    const grantedClients = perm.clients.filter(c => c.granted);
                    return (
                      <GlassCard key={perm.service} style={{ padding: 18 }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                          <span style={{ fontSize: 24, flexShrink: 0, lineHeight: 1 }}>{perm.icon}</span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                              <Text style={{ fontWeight: 600, fontSize: 14, color: textPrimary }}>
                                {perm.nameCn || perm.name}
                              </Text>
                              <Tag
                                color={perm.status === 'granted' ? 'green' : perm.status === 'denied' ? 'red' : 'default'}
                                icon={cfg.icon}
                                style={{ borderRadius: 6, fontSize: 11, border: 'none' }}
                              >
                                {cfg.label}
                              </Tag>
                            </div>
                            <Text style={{ fontSize: 11, color: textSecondary, display: 'block', marginBottom: 8 }}>
                              {perm.name}
                            </Text>
                            {grantedClients.length > 0 && (
                              <div style={{ marginBottom: 8 }}>
                                {grantedClients.slice(0, 3).map(c => (
                                  <Tooltip key={c.client} title={c.client}>
                                    <Tag
                                      style={{
                                        fontSize: 10,
                                        borderRadius: 4,
                                        border: 'none',
                                        background: isDark ? 'rgba(0,200,83,0.12)' : 'rgba(0,200,83,0.08)',
                                        color: '#00c853',
                                        marginBottom: 2,
                                        maxWidth: 160,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                        cursor: 'default',
                                      }}
                                    >
                                      {c.client.split('/').pop() || c.client}
                                    </Tag>
                                  </Tooltip>
                                ))}
                                {grantedClients.length > 3 && (
                                  <Tag style={{ fontSize: 10, border: 'none', background: 'transparent', color: textSecondary }}>
                                    +{grantedClients.length - 3}
                                  </Tag>
                                )}
                              </div>
                            )}
                            <div style={{ display: 'flex', gap: 8 }}>
                              <Button
                                size="small"
                                icon={<SettingOutlined />}
                                onClick={() => handleOpenSettings(perm)}
                                style={{ borderRadius: 6, fontSize: 12 }}
                              >
                                系统设置
                              </Button>
                              {perm.status === 'granted' && (
                                <Button
                                  size="small"
                                  danger
                                  loading={revoking === perm.service}
                                  onClick={() => handleRevoke(perm)}
                                  style={{ borderRadius: 6, fontSize: 12 }}
                                >
                                  撤销
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      </GlassCard>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Note */}
          <GlassCard style={{ padding: '14px 18px' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <QuestionCircleOutlined style={{ color: '#0070f3', fontSize: 15, marginTop: 1, flexShrink: 0 }} />
              <Text style={{ fontSize: 12, color: textSecondary, lineHeight: 1.6 }}>
                {permsData.platform === 'macos'
                  ? '权限信息来自 macOS TCC 数据库。"未知"表示尚未请求该权限，或需要完全磁盘访问权限才能读取。点击"系统设置"可在系统偏好设置中管理权限；"撤销"会调用 tccutil 重置权限（需要管理员授权）。'
                  : '权限信息来自 Windows 功能访问管理器。点击"系统设置"可跳转到对应的隐私设置页面进行管理。'}
              </Text>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
};
