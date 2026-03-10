import React from 'react';
import { Typography, Row, Col, Tag, Spin, Button, Collapse } from 'antd';
import {
  MedicineBoxOutlined, CheckCircleOutlined, WarningOutlined,
  CloseCircleOutlined, ReloadOutlined, CodeOutlined,
} from '@ant-design/icons';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';
import { usePolling } from '@openclaw-dash/ui/hooks/usePolling';
import { getDoctor } from '@openclaw-dash/api-client';

const { Title, Text } = Typography;

const iconMap = {
  ok: <CheckCircleOutlined style={{ color: '#00c853', fontSize: 16 }} />,
  warn: <WarningOutlined style={{ color: '#ff9500', fontSize: 16 }} />,
  error: <CloseCircleOutlined style={{ color: '#ff3b30', fontSize: 16 }} />,
};

const colorMap = { ok: '#00c853', warn: '#ff9500', error: '#ff3b30' };

export const Diagnostics: React.FC = () => {
  const { data, loading, refresh } = usePolling(getDoctor, 60000);

  if (loading && !data) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}><Spin size="large" /></div>;
  }

  const issues = data?.issues || [];
  const okCount = issues.filter(i => i.level === 'ok').length;
  const warnCount = issues.filter(i => i.level === 'warn').length;
  const errorCount = issues.filter(i => i.level === 'error').length;
  const overallStatus = errorCount > 0 ? 'error' : warnCount > 0 ? 'warn' : 'ok';
  const overallLabel = { ok: '正常', warn: '有警告', error: '有错误' }[overallStatus];

  return (
    <div style={{ padding: '0 4px' }}>
      {/* Overview */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={6}>
          <GlassCard glow="green" style={{ padding: 20, textAlign: 'center' }}>
            <div style={{ fontSize: 32, fontWeight: 700, color: '#00c853' }}>{okCount}</div>
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>通过</Text>
          </GlassCard>
        </Col>
        <Col xs={6}>
          <GlassCard glow="orange" style={{ padding: 20, textAlign: 'center' }}>
            <div style={{ fontSize: 32, fontWeight: 700, color: '#ff9500' }}>{warnCount}</div>
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>警告</Text>
          </GlassCard>
        </Col>
        <Col xs={6}>
          <GlassCard glow="red" style={{ padding: 20, textAlign: 'center' }}>
            <div style={{ fontSize: 32, fontWeight: 700, color: '#ff3b30' }}>{errorCount}</div>
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>错误</Text>
          </GlassCard>
        </Col>
        <Col xs={6}>
          <GlassCard style={{ padding: 20, textAlign: 'center' }}>
            <Tag color={overallStatus === 'ok' ? 'green' : overallStatus === 'warn' ? 'orange' : 'red'}
              style={{ borderRadius: 8, border: 'none', fontSize: 16, padding: '4px 16px' }}>
              {overallLabel}
            </Tag>
            <div style={{ marginTop: 8 }}>
              <Button type="text" icon={<ReloadOutlined />} onClick={refresh} style={{ color: '#8b8ba3' }}>
                重新检查
              </Button>
            </div>
          </GlassCard>
        </Col>
      </Row>

      {/* Issues List */}
      <GlassCard style={{ padding: 24, marginBottom: 16 }}>
        <Title level={5} style={{ color: '#e4e4ec', marginBottom: 16 }}>
          <MedicineBoxOutlined style={{ marginRight: 8, color: '#0070f3' }} />
          诊断详情
        </Title>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {issues.map((issue, idx) => (
            <div
              key={idx}
              style={{
                padding: '10px 16px',
                borderRadius: 10,
                background: issue.level === 'error' ? 'rgba(255,59,48,0.08)' :
                  issue.level === 'warn' ? 'rgba(255,149,0,0.06)' : 'rgba(0,200,83,0.04)',
                border: `1px solid ${colorMap[issue.level]}15`,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              {iconMap[issue.level]}
              <Text style={{ fontSize: 13, flex: 1, fontFamily: 'monospace' }}>{issue.message}</Text>
            </div>
          ))}
          {issues.length === 0 && (
            <div style={{ textAlign: 'center', padding: 20, color: '#8b8ba3' }}>暂无诊断数据</div>
          )}
        </div>
      </GlassCard>

      {/* Raw Output */}
      <GlassCard style={{ padding: 24 }}>
        <Collapse ghost items={[{
          key: 'raw',
          label: <span style={{ color: '#8b8ba3' }}><CodeOutlined style={{ marginRight: 8 }} />原始输出</span>,
          children: (
            <pre style={{
              background: 'rgba(0,0,0,0.3)',
              padding: 16,
              borderRadius: 10,
              fontSize: 12,
              fontFamily: 'monospace',
              color: '#e4e4ec',
              overflow: 'auto',
              maxHeight: 400,
              whiteSpace: 'pre-wrap',
            }}>
              {data?.raw || '(empty)'}
            </pre>
          ),
        }]} />
      </GlassCard>
    </div>
  );
};
