import React, { useState } from 'react';
import { Typography, Row, Col, Switch, Space, Button, Tooltip, Spin, Modal, Form, Input, Select, message, Popconfirm } from 'antd';
import {
  ClockCircleOutlined, PlayCircleOutlined,
  CheckCircleOutlined, WarningOutlined,
  PlusOutlined, DeleteOutlined,
} from '@ant-design/icons';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';
import { usePolling } from '@openclaw-dash/ui/hooks/usePolling';
import { getCronJobs, cronRun, cronToggle, cronDelete, cronAdd, getAgents } from '@openclaw-dash/api-client';

const { Text } = Typography;

const formatDuration = (ms: number) => {
  if (!ms) return '--';
  if (ms < 1000) return `${ms}ms`;
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}秒`;
  const m = Math.floor(s / 60);
  const rs = s % 60;
  return `${m}分${rs}秒`;
};

const formatTime = (ms: number) => {
  if (!ms) return '--';
  const d = new Date(ms);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow = d.toDateString() === tomorrow.toDateString();
  const time = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  if (isToday) return `今天 ${time}`;
  if (isTomorrow) return `明天 ${time}`;
  return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }) + ' ' + time;
};

export const CronJobs: React.FC = () => {
  const { data, loading, refresh } = usePolling(getCronJobs, 30000);
  const { data: agents } = usePolling(getAgents, 60000);
  const [addOpen, setAddOpen] = useState(false);
  const [addLoading, setAddLoading] = useState(false);
  const [form] = Form.useForm();
  const jobs = data?.jobs || [];

  const handleToggle = async (id: string, enabled: boolean) => {
    await cronToggle(id, enabled);
    message.success(enabled ? '已启用' : '已禁用');
    refresh();
  };

  const handleRun = async (id: string) => {
    message.loading({ content: '正在执行...', key: 'cron-run' });
    await cronRun(id);
    message.success({ content: '已触发执行', key: 'cron-run' });
    setTimeout(refresh, 2000);
  };

  const handleDelete = async (id: string) => {
    await cronDelete(id);
    message.success('已删除');
    refresh();
  };

  const handleAdd = async () => {
    try {
      const values = await form.validateFields();
      setAddLoading(true);
      await cronAdd(values);
      message.success('任务已创建');
      setAddOpen(false);
      form.resetFields();
      refresh();
    } catch { /* validation error */ }
    finally { setAddLoading(false); }
  };

  if (loading && !data) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}><Spin size="large" /></div>;
  }

  const enabledCount = jobs.filter(j => j.enabled).length;
  const okCount = jobs.filter(j => j.state?.lastRunStatus === 'ok').length;

  return (
    <div style={{ padding: '0 4px' }}>
      {/* Overview */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={6}>
          <GlassCard glow="blue" style={{ padding: 20, textAlign: 'center' }}>
            <div style={{ fontSize: 32, fontWeight: 700, color: '#0070f3' }}>{jobs.length}</div>
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>总任务</Text>
          </GlassCard>
        </Col>
        <Col xs={6}>
          <GlassCard glow="green" style={{ padding: 20, textAlign: 'center' }}>
            <div style={{ fontSize: 32, fontWeight: 700, color: '#00c853' }}>{enabledCount}</div>
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>已启用</Text>
          </GlassCard>
        </Col>
        <Col xs={6}>
          <GlassCard glow="orange" style={{ padding: 20, textAlign: 'center' }}>
            <div style={{ fontSize: 32, fontWeight: 700, color: '#ff9500' }}>{okCount}/{jobs.length}</div>
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>成功率</Text>
          </GlassCard>
        </Col>
        <Col xs={6}>
          <GlassCard style={{ padding: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }} onClick={() => setAddOpen(true)}>
            <PlusOutlined style={{ fontSize: 28, color: '#0070f3' }} />
            <div style={{ marginLeft: 8, fontWeight: 600 }}>新建任务</div>
          </GlassCard>
        </Col>
      </Row>

      {/* Job Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {jobs.map((job) => (
          <GlassCard key={job.id} style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, background: job.enabled ? 'rgba(0,112,243,0.15)' : 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <ClockCircleOutlined style={{ fontSize: 20, color: job.enabled ? '#0070f3' : '#8b8ba3' }} />
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 16 }}>{job.name}</div>
                  <div style={{ fontSize: 13, color: '#8b8ba3' }}>Agent: {job.agentId} · ID: {job.id.slice(0, 8)}</div>
                </div>
              </div>
              <Space>
                <Tooltip title={job.enabled ? '禁用' : '启用'}>
                  <Switch checked={job.enabled} onChange={(v) => handleToggle(job.id, v)} style={{ background: job.enabled ? '#0070f3' : undefined }} />
                </Tooltip>
                <Button type="text" icon={<PlayCircleOutlined />} style={{ color: '#00c853' }} onClick={() => handleRun(job.id)}>执行</Button>
                <Popconfirm title="确认删除此任务？" onConfirm={() => handleDelete(job.id)} okText="删除" cancelText="取消" okButtonProps={{ danger: true }}>
                  <Button type="text" icon={<DeleteOutlined />} style={{ color: '#ff3b30' }} />
                </Popconfirm>
              </Space>
            </div>
            <Row gutter={16}>
              <Col xs={24} sm={6}>
                <div className="glass-card" style={{ padding: '10px 14px', borderRadius: 10 }}>
                  <div style={{ fontSize: 11, color: '#8b8ba3' }}>调度</div>
                  <div style={{ fontFamily: 'monospace', fontWeight: 600, marginTop: 2 }}>{job.schedule.expr}</div>
                  <div style={{ fontSize: 11, color: '#8b8ba3' }}>{job.schedule.tz}</div>
                </div>
              </Col>
              <Col xs={24} sm={6}>
                <div className="glass-card" style={{ padding: '10px 14px', borderRadius: 10 }}>
                  <div style={{ fontSize: 11, color: '#8b8ba3' }}>上次</div>
                  <div style={{ fontWeight: 600, marginTop: 2 }}>{formatTime(job.state?.lastRunAtMs)}</div>
                  <Space size={4}>
                    {job.state?.lastRunStatus === 'ok' ? <CheckCircleOutlined style={{ color: '#00c853', fontSize: 12 }} /> : <WarningOutlined style={{ color: '#ff3b30', fontSize: 12 }} />}
                    <span style={{ fontSize: 11, color: job.state?.lastRunStatus === 'ok' ? '#00c853' : '#ff3b30' }}>{job.state?.lastRunStatus === 'ok' ? '成功' : '失败'}</span>
                  </Space>
                </div>
              </Col>
              <Col xs={24} sm={6}>
                <div className="glass-card" style={{ padding: '10px 14px', borderRadius: 10 }}>
                  <div style={{ fontSize: 11, color: '#8b8ba3' }}>耗时</div>
                  <div style={{ fontWeight: 600, marginTop: 2 }}>{formatDuration(job.state?.lastDurationMs)}</div>
                </div>
              </Col>
              <Col xs={24} sm={6}>
                <div className="glass-card" style={{ padding: '10px 14px', borderRadius: 10 }}>
                  <div style={{ fontSize: 11, color: '#8b8ba3' }}>下次</div>
                  <div style={{ fontWeight: 600, marginTop: 2 }}>{formatTime(job.state?.nextRunAtMs)}</div>
                </div>
              </Col>
            </Row>
          </GlassCard>
        ))}
      </div>

      {/* Add Modal */}
      <Modal
        title="新建定时任务"
        open={addOpen}
        onCancel={() => setAddOpen(false)}
        onOk={handleAdd}
        confirmLoading={addLoading}
        okText="创建"
        cancelText="取消"
        style={{ background: 'rgba(22,22,35,0.95)', backdropFilter: 'blur(var(--blur))' }}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="任务名称" rules={[{ required: true, message: '请输入任务名称' }]}>
            <Input placeholder="例：每日新闻摘要" />
          </Form.Item>
          <Form.Item name="schedule" label="Cron 表达式" rules={[{ required: true }]}>
            <Input placeholder="0 8 * * *" style={{ fontFamily: 'monospace' }} />
          </Form.Item>
          <Form.Item name="tz" label="时区" initialValue="Asia/Shanghai">
            <Input />
          </Form.Item>
          <Form.Item name="message" label="任务指令" rules={[{ required: true }]}>
            <Input.TextArea rows={3} placeholder="发送给 agent 的消息/指令" />
          </Form.Item>
          <Form.Item name="agentId" label="Agent">
            <Select placeholder="默认 agent" allowClear>
              {(agents || []).map((a: { id: string; name: string }) => (
                <Select.Option key={a.id} value={a.id}>{a.name || a.id}</Select.Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
