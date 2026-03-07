import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Tabs, Form, Input, Switch, Select, InputNumber, Button, message,
  Typography, Space, Tag, Table, Modal, Popconfirm, Spin, Empty, Tooltip, Divider, Radio,
} from 'antd';
import {
  SaveOutlined, PlusOutlined, EditOutlined, DeleteOutlined,
  ReloadOutlined, CloudDownloadOutlined, SettingOutlined,
  RobotOutlined, ApiOutlined, NodeIndexOutlined, ToolOutlined,
  ThunderboltOutlined, AppstoreOutlined, SafetyOutlined,
  UserOutlined, BulbOutlined, CloudUploadOutlined,
  LinkOutlined, GlobalOutlined,
} from '@ant-design/icons';
import { GlassCard, PageSkeleton } from '@openclaw-dash/ui';
import {
  getConfig, saveConfig, writeFullConfig,
  getUpdateStatus, performUpdate,
} from '@openclaw-dash/api-client';

const { Title, Text } = Typography;
const { TabPane } = Tabs;

type AnyConfig = Record<string, unknown>;

function getNestedValue(obj: AnyConfig, path: string): unknown {
  return path.split('.').reduce((cur: unknown, key) => {
    if (cur && typeof cur === 'object') return (cur as AnyConfig)[key];
    return undefined;
  }, obj);
}

function setNestedValue(obj: AnyConfig, path: string, value: unknown): AnyConfig {
  const clone = JSON.parse(JSON.stringify(obj));
  const keys = path.split('.');
  let cur = clone;
  for (let i = 0; i < keys.length - 1; i++) {
    if (cur[keys[i]] === undefined || typeof cur[keys[i]] !== 'object') cur[keys[i]] = {};
    cur = cur[keys[i]] as AnyConfig;
  }
  cur[keys[keys.length - 1]] = value;
  return clone;
}

const cardStyle: React.CSSProperties = { padding: 24, marginBottom: 16 };
const labelStyle: React.CSSProperties = { color: 'var(--text-secondary)', fontSize: 12, marginBottom: 4 };
const sectionTitle: React.CSSProperties = { color: 'var(--text-primary)', marginBottom: 16, marginTop: 0 };

const SaveButton: React.FC<{ onClick: () => void; loading?: boolean }> = ({ onClick, loading }) => (
  <Button type="primary" icon={<SaveOutlined />} onClick={onClick} loading={loading}
    style={{ background: '#0070f3', borderColor: '#0070f3' }}>
    保存
  </Button>
);

// ─── General Tab ───
const GeneralTab: React.FC<{ config: AnyConfig; onSave: (path: string, value: unknown) => Promise<void> }> = ({ config, onSave }) => {
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();
  const gateway = (config.gateway || {}) as AnyConfig;
  const messages = (config.messages || {}) as AnyConfig;
  const commands = (config.commands || {}) as AnyConfig;

  useEffect(() => {
    form.setFieldsValue({
      gatewayPort: gateway.port ?? 3578,
      gatewayMode: gateway.mode ?? 'development',
      gatewayBind: gateway.bind ?? '127.0.0.1',
      ackReactionScope: (messages as AnyConfig).ackReactionScope ?? 'all',
      commandsNative: (commands as AnyConfig).native ?? true,
      commandsRestart: (commands as AnyConfig).restart ?? true,
      commandsOwnerDisplay: (commands as AnyConfig).ownerDisplay ?? true,
    });
  }, [config]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const vals = form.getFieldsValue();
      let updated = { ...config };
      updated = setNestedValue(updated, 'gateway.port', vals.gatewayPort);
      updated = setNestedValue(updated, 'gateway.mode', vals.gatewayMode);
      updated = setNestedValue(updated, 'gateway.bind', vals.gatewayBind);
      updated = setNestedValue(updated, 'messages.ackReactionScope', vals.ackReactionScope);
      updated = setNestedValue(updated, 'commands.native', vals.commandsNative);
      updated = setNestedValue(updated, 'commands.restart', vals.commandsRestart);
      updated = setNestedValue(updated, 'commands.ownerDisplay', vals.commandsOwnerDisplay);
      await onSave('', updated);
      message.success('通用设置已保存');
    } catch { message.error('保存失败'); }
    setSaving(false);
  };

  return (
    <>
      <GlassCard style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <Title level={5} style={sectionTitle}>网关设置</Title>
          <SaveButton onClick={handleSave} loading={saving} />
        </div>
        <Form form={form} layout="vertical">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
            <Form.Item name="gatewayPort" label={<span style={labelStyle}>端口</span>}>
              <InputNumber min={1} max={65535} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="gatewayMode" label={<span style={labelStyle}>运行模式</span>}>
              <Select>
                <Select.Option value="development">development</Select.Option>
                <Select.Option value="production">production</Select.Option>
              </Select>
            </Form.Item>
            <Form.Item name="gatewayBind" label={<span style={labelStyle}>绑定地址</span>}>
              <Input />
            </Form.Item>
          </div>
        </Form>
      </GlassCard>
      <GlassCard style={cardStyle}>
        <Title level={5} style={sectionTitle}>消息与命令</Title>
        <Form form={form} layout="vertical">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
            <Form.Item name="ackReactionScope" label={<span style={labelStyle}>确认反应范围</span>}>
              <Select>
                <Select.Option value="all">all</Select.Option>
                <Select.Option value="none">none</Select.Option>
                <Select.Option value="owner">owner</Select.Option>
              </Select>
            </Form.Item>
            <div />
            <Form.Item name="commandsNative" label={<span style={labelStyle}>原生命令</span>} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="commandsRestart" label={<span style={labelStyle}>重启命令</span>} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="commandsOwnerDisplay" label={<span style={labelStyle}>所有者显示</span>} valuePropName="checked">
              <Switch />
            </Form.Item>
          </div>
        </Form>
      </GlassCard>
    </>
  );
};

// ─── Models Tab ───
const ModelsTab: React.FC<{ config: AnyConfig; onSave: (path: string, value: unknown) => Promise<void> }> = ({ config, onSave }) => {
  const [saving, setSaving] = useState(false);
  const [editProvider, setEditProvider] = useState<{ key: string; data: AnyConfig } | null>(null);
  const [providerForm] = Form.useForm();
  const [form] = Form.useForm();

  const models = (config.models || {}) as AnyConfig;
  const providers = (models.providers || {}) as AnyConfig;
  const agents = (config.agents || {}) as AnyConfig;
  const defaults = (agents.defaults || {}) as AnyConfig;
  const modelDefaults = (defaults.model || {}) as AnyConfig;
  const aliases = (models.aliases || {}) as AnyConfig;

  useEffect(() => {
    form.setFieldsValue({
      modelsMode: models.mode ?? 'router',
      primaryModel: modelDefaults.primary ?? '',
      fallbacks: Array.isArray(modelDefaults.fallbacks) ? (modelDefaults.fallbacks as string[]).join(', ') : '',
    });
  }, [config]);

  const providerList = Object.entries(providers).map(([key, val]) => ({
    key,
    ...(val as AnyConfig),
  }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const vals = form.getFieldsValue();
      let updated = { ...config };
      updated = setNestedValue(updated, 'models.mode', vals.modelsMode);
      updated = setNestedValue(updated, 'agents.defaults.model.primary', vals.primaryModel);
      const fb = vals.fallbacks ? String(vals.fallbacks).split(',').map((s: string) => s.trim()).filter(Boolean) : [];
      updated = setNestedValue(updated, 'agents.defaults.model.fallbacks', fb);
      await onSave('', updated);
      message.success('模型设置已保存');
    } catch { message.error('保存失败'); }
    setSaving(false);
  };

  const handleProviderSave = async () => {
    try {
      const vals = providerForm.getFieldsValue();
      let updated = JSON.parse(JSON.stringify(config));
      if (!updated.models) updated.models = {};
      if (!updated.models.providers) updated.models.providers = {};
      updated.models.providers[vals.key || editProvider?.key] = {
        baseUrl: vals.baseUrl,
        apiKey: vals.apiKey,
        models: vals.models ? String(vals.models).split(',').map((s: string) => s.trim()).filter(Boolean) : [],
      };
      await onSave('', updated);
      message.success('提供商已保存');
      setEditProvider(null);
    } catch { message.error('保存失败'); }
  };

  const handleProviderDelete = async (key: string) => {
    const updated = JSON.parse(JSON.stringify(config));
    delete updated.models?.providers?.[key];
    await onSave('', updated);
    message.success('提供商已删除');
  };

  return (
    <>
      <GlassCard style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <Title level={5} style={sectionTitle}>模型配置</Title>
          <SaveButton onClick={handleSave} loading={saving} />
        </div>
        <Form form={form} layout="vertical">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
            <Form.Item name="modelsMode" label={<span style={labelStyle}>路由模式</span>}>
              <Select>
                <Select.Option value="router">router</Select.Option>
                <Select.Option value="direct">direct</Select.Option>
                <Select.Option value="fallback">fallback</Select.Option>
              </Select>
            </Form.Item>
            <Form.Item name="primaryModel" label={<span style={labelStyle}>主模型</span>}>
              <Input placeholder="e.g. claude-sonnet-4-20250514" />
            </Form.Item>
            <Form.Item name="fallbacks" label={<span style={labelStyle}>备选模型 (逗号分隔)</span>}>
              <Input placeholder="model-a, model-b" />
            </Form.Item>
          </div>
        </Form>
        {Object.keys(aliases).length > 0 && (
          <>
            <Divider style={{ borderColor: 'rgba(255,255,255,0.06)' }} />
            <Title level={5} style={{ ...sectionTitle, fontSize: 14 }}>别名</Title>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {Object.entries(aliases).map(([alias, target]) => (
                <Tag key={alias} color="blue">{alias} → {String(target)}</Tag>
              ))}
            </div>
          </>
        )}
      </GlassCard>

      <GlassCard style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Title level={5} style={sectionTitle}>提供商</Title>
          <Button icon={<PlusOutlined />} onClick={() => {
            setEditProvider({ key: '', data: {} });
            providerForm.resetFields();
          }}>添加</Button>
        </div>
        <Table
          dataSource={providerList}
          rowKey="key"
          pagination={false}
          size="small"
          columns={[
            { title: '名称', dataIndex: 'key', width: 140, render: (v: string) => <Text strong style={{ color: 'var(--text-primary)' }}>{v}</Text> },
            { title: 'Base URL', dataIndex: 'baseUrl', ellipsis: true, render: (v: string) => <Text style={{ color: 'var(--text-secondary)' }}>{v || '-'}</Text> },
            { title: 'API Key', dataIndex: 'apiKey', width: 200, render: (v: string) => v ? <Text style={{ color: 'var(--text-secondary)' }}>{'••••' + String(v).slice(-4)}</Text> : <Tag>未设置</Tag> },
            { title: '模型数', dataIndex: 'models', width: 80, render: (v: unknown) => <Tag color="blue">{Array.isArray(v) ? v.length : 0}</Tag> },
            {
              title: '操作', width: 100, render: (_: unknown, record: AnyConfig) => (
                <Space>
                  <Button type="text" size="small" icon={<EditOutlined />} onClick={() => {
                    setEditProvider({ key: record.key as string, data: record });
                    providerForm.setFieldsValue({
                      key: record.key,
                      baseUrl: record.baseUrl,
                      apiKey: record.apiKey,
                      models: Array.isArray(record.models) ? (record.models as string[]).join(', ') : '',
                    });
                  }} />
                  <Popconfirm title="确定删除?" onConfirm={() => handleProviderDelete(record.key as string)}>
                    <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </GlassCard>

      <Modal title={editProvider?.key ? `编辑提供商: ${editProvider.key}` : '添加提供商'} open={!!editProvider}
        onCancel={() => setEditProvider(null)} onOk={handleProviderSave} okText="保存" cancelText="取消">
        <Form form={providerForm} layout="vertical">
          <Form.Item name="key" label="提供商名称" rules={[{ required: true }]}>
            <Input disabled={!!editProvider?.key} placeholder="e.g. openai" />
          </Form.Item>
          <Form.Item name="baseUrl" label="Base URL">
            <Input placeholder="https://api.openai.com/v1" />
          </Form.Item>
          <Form.Item name="apiKey" label="API Key">
            <Input.Password placeholder="sk-..." />
          </Form.Item>
          <Form.Item name="models" label="模型列表 (逗号分隔)">
            <Input.TextArea rows={2} placeholder="gpt-4o, gpt-4o-mini" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

// ─── Agents Tab ───
const AgentsTab: React.FC<{ config: AnyConfig; onSave: (path: string, value: unknown) => Promise<void> }> = ({ config, onSave }) => {
  const [saving, setSaving] = useState(false);
  const [editAgent, setEditAgent] = useState<AnyConfig | null>(null);
  const [agentForm] = Form.useForm();
  const [form] = Form.useForm();

  const agents = (config.agents || {}) as AnyConfig;
  const defaults = (agents.defaults || {}) as AnyConfig;
  const agentList: AnyConfig[] = Array.isArray(agents.list) ? (agents.list as AnyConfig[]) : [];

  useEffect(() => {
    form.setFieldsValue({
      workspace: defaults.workspace ?? '',
      compaction: defaults.compaction ?? true,
      maxConcurrent: defaults.maxConcurrent ?? 5,
      subagents: defaults.subagents ?? true,
    });
  }, [config]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const vals = form.getFieldsValue();
      let updated = { ...config };
      updated = setNestedValue(updated, 'agents.defaults.workspace', vals.workspace);
      updated = setNestedValue(updated, 'agents.defaults.compaction', vals.compaction);
      updated = setNestedValue(updated, 'agents.defaults.maxConcurrent', vals.maxConcurrent);
      updated = setNestedValue(updated, 'agents.defaults.subagents', vals.subagents);
      await onSave('', updated);
      message.success('智能体默认设置已保存');
    } catch { message.error('保存失败'); }
    setSaving(false);
  };

  const handleAgentSave = async () => {
    try {
      const vals = agentForm.getFieldsValue();
      const updated = JSON.parse(JSON.stringify(config));
      if (!updated.agents) updated.agents = {};
      if (!Array.isArray(updated.agents.list)) updated.agents.list = [];
      const tools = vals.tools ? String(vals.tools).split(',').map((s: string) => s.trim()).filter(Boolean) : [];
      const identity = vals.identity?.name || vals.identity?.emoji ? { name: vals.identity.name, emoji: vals.identity.emoji } : undefined;
      const agent = { id: vals.id, name: vals.name, workspace: vals.workspace, identity, tools };
      const idx = updated.agents.list.findIndex((a: AnyConfig) => a.id === vals.id);
      if (idx >= 0) updated.agents.list[idx] = agent;
      else updated.agents.list.push(agent);
      await onSave('', updated);
      message.success('智能体已保存');
      setEditAgent(null);
    } catch { message.error('保存失败'); }
  };

  const handleAgentDelete = async (id: string) => {
    const updated = JSON.parse(JSON.stringify(config));
    if (updated.agents?.list) {
      updated.agents.list = (updated.agents.list as AnyConfig[]).filter((a) => a.id !== id);
      await onSave('', updated);
      message.success('智能体已删除');
    }
  };

  return (
    <>
      <GlassCard style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <Title level={5} style={sectionTitle}>默认设置</Title>
          <SaveButton onClick={handleSave} loading={saving} />
        </div>
        <Form form={form} layout="vertical">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
            <Form.Item name="workspace" label={<span style={labelStyle}>默认工作区</span>}>
              <Input placeholder="~/.openclaw/workspace" />
            </Form.Item>
            <Form.Item name="maxConcurrent" label={<span style={labelStyle}>最大并发</span>}>
              <InputNumber min={1} max={50} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="compaction" label={<span style={labelStyle}>上下文压缩</span>} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="subagents" label={<span style={labelStyle}>子智能体</span>} valuePropName="checked">
              <Switch />
            </Form.Item>
          </div>
        </Form>
      </GlassCard>

      <GlassCard style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Title level={5} style={sectionTitle}>智能体列表</Title>
          <Button icon={<PlusOutlined />} onClick={() => { setEditAgent({}); agentForm.resetFields(); }}>添加</Button>
        </div>
        <Table
          dataSource={agentList}
          rowKey="id"
          pagination={false}
          size="small"
          columns={[
            { title: 'ID', dataIndex: 'id', width: 140, render: (v: string) => <Text strong style={{ color: 'var(--text-primary)' }}>{v}</Text> },
            { title: '名称', dataIndex: 'name', render: (v: string) => <Text style={{ color: 'var(--text-secondary)' }}>{v || '-'}</Text> },
            { title: '工作区', dataIndex: 'workspace', ellipsis: true, render: (v: string) => <Text style={{ color: 'var(--text-secondary)' }}>{v || '默认'}</Text> },
            { title: '身份', dataIndex: 'identity', ellipsis: true, render: (v: unknown) => {
              if (!v || typeof v !== 'object') return <Text style={{ color: 'var(--text-secondary)' }}>-</Text>;
              const id = v as { name?: string; emoji?: string };
              return <Text style={{ color: 'var(--text-secondary)' }}>{id.emoji || ''} {id.name || '-'}</Text>;
            }},
            { title: '工具', dataIndex: 'tools', width: 100, render: (v: unknown) => {
              if (Array.isArray(v)) return <Tag color="blue">{v.length}</Tag>;
              if (v && typeof v === 'object') {
                const t = v as { allow?: string[]; deny?: string[] };
                return <Tag color="blue">{(t.allow?.length || 0)} / {(t.deny?.length || 0)}</Tag>;
              }
              return <Tag>0</Tag>;
            }},
            {
              title: '操作', width: 100, render: (_: unknown, record: AnyConfig) => (
                <Space>
                  <Button type="text" size="small" icon={<EditOutlined />} onClick={() => {
                    setEditAgent(record);
                    agentForm.setFieldsValue({
                      ...record,
                      tools: Array.isArray(record.tools) ? (record.tools as string[]).join(', ')
                        : (record.tools?.allow ? (record.tools.allow as string[]).join(', ') : ''),
                    });
                  }} />
                  <Popconfirm title="确定删除?" onConfirm={() => handleAgentDelete(record.id as string)}>
                    <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </GlassCard>

      <Modal title={editAgent && (editAgent as AnyConfig).id ? `编辑智能体: ${(editAgent as AnyConfig).id}` : '添加智能体'}
        open={!!editAgent} onCancel={() => setEditAgent(null)} onOk={handleAgentSave} okText="保存" cancelText="取消">
        <Form form={agentForm} layout="vertical">
          <Form.Item name="id" label="ID" rules={[{ required: true }]}>
            <Input disabled={!!(editAgent as AnyConfig)?.id} />
          </Form.Item>
          <Form.Item name="name" label="名称">
            <Input />
          </Form.Item>
          <Form.Item name="workspace" label="工作区">
            <Input placeholder="留空使用默认" />
          </Form.Item>
          <Form.Item name={['identity', 'name']} label="身份名称">
            <Input placeholder="RyanBuddy" />
          </Form.Item>
          <Form.Item name={['identity', 'emoji']} label="身份图标">
            <Input placeholder="🤖" />
          </Form.Item>
          <Form.Item name="tools" label="工具 (逗号分隔)">
            <Input.TextArea rows={2} placeholder="shell, web, github" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

// ─── Channels Tab ───
const ChannelsTab: React.FC<{ config: AnyConfig; onSave: (path: string, value: unknown) => Promise<void> }> = ({ config, onSave }) => {
  const [saving, setSaving] = useState(false);
  const channels = (config.channels || {}) as AnyConfig;

  const handleSaveRaw = async (value: string) => {
    setSaving(true);
    try {
      const parsed = JSON.parse(value);
      const updated = setNestedValue({ ...config }, 'channels', parsed);
      await onSave('', updated);
      message.success('渠道配置已保存');
    } catch { message.error('JSON 格式错误'); }
    setSaving(false);
  };

  const channelEntries = Object.entries(channels);

  return (
    <>
      {channelEntries.length === 0 ? (
        <GlassCard style={cardStyle}>
          <Empty description="暂无渠道配置" />
        </GlassCard>
      ) : channelEntries.map(([type, cfg]) => (
        <GlassCard key={type} style={cardStyle}>
          <Title level={5} style={sectionTitle}>
            <Tag color="blue" style={{ marginRight: 8 }}>{type}</Tag>
            渠道
          </Title>
          {typeof cfg === 'object' && cfg !== null ? (() => {
            const c = cfg as AnyConfig;
            const topProps = Object.entries(c).filter(([k]) => k !== 'accounts' && typeof c[k] !== 'object');
            const accounts = (c.accounts || {}) as AnyConfig;
            return (
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
                  {topProps.map(([k, v]) => (
                    <Tag key={k} color="default" style={{ fontSize: 12 }}>{k}: {String(v)}</Tag>
                  ))}
                </div>
                {Object.entries(accounts).length > 0 && (
                  <>
                    <Text strong style={{ color: 'var(--text-primary)', fontSize: 13, display: 'block', marginBottom: 8 }}>Accounts</Text>
                    {Object.entries(accounts).map(([accId, acc]) => {
                      const a = acc as AnyConfig;
                      return (
                        <div key={accId} style={{ marginBottom: 12, padding: 12, background: 'rgba(255,255,255,0.03)', borderRadius: 8 }}>
                          <Text strong style={{ color: 'var(--text-primary)' }}>{accId}</Text>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 8 }}>
                            <div>
                              <div style={labelStyle}>Bot Token</div>
                              <Input.Password value={String(a.botToken ?? '')} readOnly style={{ width: '100%' }} />
                            </div>
                            <div>
                              <div style={labelStyle}>DM Policy</div>
                              <Tag>{String(a.dmPolicy ?? '-')}</Tag>
                            </div>
                            <div>
                              <div style={labelStyle}>Streaming</div>
                              <Tag color={a.streaming && a.streaming !== 'off' ? 'green' : 'default'}>
                                {String(a.streaming ?? '关闭')}
                              </Tag>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            );
          })() : (
            <div style={{ padding: 12, background: 'rgba(255,255,255,0.03)', borderRadius: 8 }}>
              <pre style={{ color: 'var(--text-secondary)', margin: 0, fontSize: 12, whiteSpace: 'pre-wrap' }}>
                {JSON.stringify(cfg, null, 2)}
              </pre>
            </div>
          )}
        </GlassCard>
      ))}
      <GlassCard style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <Title level={5} style={sectionTitle}>原始 JSON 编辑</Title>
          <SaveButton onClick={() => {
            const el = document.getElementById('channels-raw-editor') as HTMLTextAreaElement;
            if (el) handleSaveRaw(el.value);
          }} loading={saving} />
        </div>
        <Input.TextArea
          id="channels-raw-editor"
          defaultValue={JSON.stringify(channels, null, 2)}
          rows={10}
          style={{ fontFamily: 'monospace', fontSize: 12 }}
        />
      </GlassCard>
    </>
  );
};

// ─── Bindings Tab ───
const BindingsTab: React.FC<{ config: AnyConfig; onSave: (path: string, value: unknown) => Promise<void> }> = ({ config, onSave }) => {
  const [saving, setSaving] = useState(false);
  const [editBinding, setEditBinding] = useState<AnyConfig | null>(null);
  const [bindingForm] = Form.useForm();

  const bindings: AnyConfig[] = Array.isArray(config.bindings) ? (config.bindings as AnyConfig[]) : [];

  const handleDelete = async (index: number) => {
    const updated = JSON.parse(JSON.stringify(config));
    (updated.bindings as AnyConfig[]).splice(index, 1);
    await onSave('', updated);
    message.success('绑定已删除');
  };

  const handleBindingSave = async () => {
    const vals = bindingForm.getFieldsValue();
    const updated = JSON.parse(JSON.stringify(config));
    if (!Array.isArray(updated.bindings)) updated.bindings = [];
    const binding: AnyConfig = { agentId: vals.agentId, match: {} as AnyConfig };
    if (vals.channel) (binding.match as AnyConfig).channel = vals.channel;
    if (vals.accountId) (binding.match as AnyConfig).accountId = vals.accountId;
    if (editBinding && (editBinding as AnyConfig).__index !== undefined) {
      updated.bindings[(editBinding as AnyConfig).__index as number] = binding;
    } else {
      updated.bindings.push(binding);
    }
    try {
      await onSave('', updated);
      message.success('绑定已保存');
      setEditBinding(null);
    } catch { message.error('保存失败'); }
  };

  return (
    <GlassCard style={cardStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={5} style={sectionTitle}>路由绑定</Title>
        <Button icon={<PlusOutlined />} onClick={() => { setEditBinding({}); bindingForm.resetFields(); }}>添加</Button>
      </div>
      {bindings.length === 0 ? <Empty description="暂无绑定" /> : (
        <Table
          dataSource={bindings.map((b, i) => ({ ...b, __index: i, key: i }))}
          pagination={false}
          size="small"
          columns={[
            { title: 'Agent ID', dataIndex: 'agentId', render: (v: string) => <Tag color="blue">{v}</Tag> },
            { title: '渠道', render: (_: unknown, r: AnyConfig) => <Text style={{ color: 'var(--text-secondary)' }}>{((r.match as AnyConfig)?.channel as string) || '*'}</Text> },
            { title: '账户 ID', render: (_: unknown, r: AnyConfig) => <Text style={{ color: 'var(--text-secondary)' }}>{((r.match as AnyConfig)?.accountId as string) || '*'}</Text> },
            {
              title: '操作', width: 100, render: (_: unknown, record: AnyConfig) => (
                <Space>
                  <Button type="text" size="small" icon={<EditOutlined />} onClick={() => {
                    setEditBinding(record);
                    bindingForm.setFieldsValue({
                      agentId: record.agentId,
                      channel: (record.match as AnyConfig)?.channel,
                      accountId: (record.match as AnyConfig)?.accountId,
                    });
                  }} />
                  <Popconfirm title="确定删除?" onConfirm={() => handleDelete(record.__index as number)}>
                    <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      )}
      <Modal title="编辑绑定" open={!!editBinding} onCancel={() => setEditBinding(null)} onOk={handleBindingSave} okText="保存" cancelText="取消">
        <Form form={bindingForm} layout="vertical">
          <Form.Item name="agentId" label="Agent ID" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="channel" label="渠道 (留空匹配全部)">
            <Input placeholder="telegram / imessage" />
          </Form.Item>
          <Form.Item name="accountId" label="账户 ID (留空匹配全部)">
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </GlassCard>
  );
};

// ─── Tools Tab ───
const ToolsTab: React.FC<{ config: AnyConfig; onSave: (path: string, value: unknown) => Promise<void> }> = ({ config, onSave }) => {
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const tools = (config.tools || {}) as AnyConfig;
  const web = (tools.web || {}) as AnyConfig;
  const search = (web.search || {}) as AnyConfig;

  useEffect(() => {
    form.setFieldsValue({
      searchEnabled: search.enabled ?? true,
      searchProvider: search.provider ?? 'brave',
      searchApiKey: search.apiKey ?? '',
    });
  }, [config]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const vals = form.getFieldsValue();
      let updated = { ...config };
      updated = setNestedValue(updated, 'tools.web.search.enabled', vals.searchEnabled);
      updated = setNestedValue(updated, 'tools.web.search.provider', vals.searchProvider);
      updated = setNestedValue(updated, 'tools.web.search.apiKey', vals.searchApiKey);
      await onSave('', updated);
      message.success('工具设置已保存');
    } catch { message.error('保存失败'); }
    setSaving(false);
  };

  return (
    <GlassCard style={cardStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Title level={5} style={sectionTitle}>网页搜索</Title>
        <SaveButton onClick={handleSave} loading={saving} />
      </div>
      <Form form={form} layout="vertical">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
          <Form.Item name="searchEnabled" label={<span style={labelStyle}>启用</span>} valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="searchProvider" label={<span style={labelStyle}>搜索提供商</span>}>
            <Select>
              <Select.Option value="brave">Brave</Select.Option>
              <Select.Option value="serpapi">SerpAPI</Select.Option>
              <Select.Option value="google">Google</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item name="searchApiKey" label={<span style={labelStyle}>API Key</span>}>
            <Input.Password />
          </Form.Item>
        </div>
      </Form>
    </GlassCard>
  );
};

// ─── Hooks Tab ───
const HooksTab: React.FC<{ config: AnyConfig; onSave: (path: string, value: unknown) => Promise<void> }> = ({ config, onSave }) => {
  const [saving, setSaving] = useState(false);
  const hooks = (config.hooks || {}) as AnyConfig;
  const internal = (hooks.internal || {}) as AnyConfig;
  const [globalEnabled, setGlobalEnabled] = useState(!!internal.enabled);
  const [hookEntries, setHookEntries] = useState<AnyConfig>({});

  useEffect(() => {
    setGlobalEnabled(!!internal.enabled);
    setHookEntries((internal.entries || {}) as AnyConfig);
  }, [config]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = setNestedValue({ ...config }, 'hooks.internal', { enabled: globalEnabled, entries: hookEntries });
      await onSave('', updated);
      message.success('钩子设置已保存');
    } catch { message.error('保存失败'); }
    setSaving(false);
  };

  const entries = Object.entries(hookEntries);

  return (
    <GlassCard style={cardStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Title level={5} style={sectionTitle}>内部钩子</Title>
        <SaveButton onClick={handleSave} loading={saving} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, marginBottom: 12 }}>
        <Text strong style={{ color: 'var(--text-primary)' }}>全局启用</Text>
        <Switch checked={globalEnabled} onChange={setGlobalEnabled} />
      </div>
      {entries.length === 0 ? <Empty description="暂无钩子配置" /> : (
        <div style={{ display: 'grid', gap: 12 }}>
          {entries.map(([hookName, hookCfg]) => (
            <div key={hookName} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: 8 }}>
              <Text style={{ color: 'var(--text-primary)' }}>{hookName}</Text>
              <Switch
                checked={typeof hookCfg === 'object' && hookCfg !== null ? !!(hookCfg as AnyConfig).enabled : !!hookCfg}
                onChange={(checked) => setHookEntries(prev => ({
                  ...prev,
                  [hookName]: typeof prev[hookName] === 'object' && prev[hookName] !== null
                    ? { ...(prev[hookName] as AnyConfig), enabled: checked }
                    : { enabled: checked },
                }))}
              />
            </div>
          ))}
        </div>
      )}
    </GlassCard>
  );
};

// ─── Plugins Tab ───
const PluginsTab: React.FC<{ config: AnyConfig; onSave: (path: string, value: unknown) => Promise<void> }> = ({ config, onSave }) => {
  const [saving, setSaving] = useState(false);
  const plugins = (config.plugins || {}) as AnyConfig;
  const entries = (plugins.entries || {}) as AnyConfig;
  const [localState, setLocalState] = useState<AnyConfig>({});

  useEffect(() => { setLocalState(entries); }, [config]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = setNestedValue({ ...config }, 'plugins.entries', localState);
      await onSave('', updated);
      message.success('插件设置已保存');
    } catch { message.error('保存失败'); }
    setSaving(false);
  };

  const pluginList = Object.entries(localState);

  return (
    <GlassCard style={cardStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Title level={5} style={sectionTitle}>插件管理</Title>
        <SaveButton onClick={handleSave} loading={saving} />
      </div>
      {pluginList.length === 0 ? <Empty description="暂无插件配置" /> : (
        <div style={{ display: 'grid', gap: 12 }}>
          {pluginList.map(([name, cfg]) => (
            <div key={name} style={{ padding: 12, background: 'rgba(255,255,255,0.03)', borderRadius: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Text strong style={{ color: 'var(--text-primary)' }}>{name}</Text>
                <Switch
                  checked={typeof cfg === 'object' && cfg !== null ? (cfg as AnyConfig).enabled !== false : !!cfg}
                  onChange={(checked) => setLocalState(prev => ({
                    ...prev,
                    [name]: typeof prev[name] === 'object' && prev[name] !== null
                      ? { ...(prev[name] as AnyConfig), enabled: checked }
                      : { enabled: checked },
                  }))}
                />
              </div>
              {typeof cfg === 'object' && cfg !== null && Object.keys(cfg as AnyConfig).length > 1 && (
                <pre style={{ color: 'var(--text-secondary)', margin: 0, fontSize: 11, whiteSpace: 'pre-wrap' }}>
                  {JSON.stringify(cfg, null, 2)}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </GlassCard>
  );
};

// ─── ACP Tab ───
const ACPTab: React.FC<{ config: AnyConfig; onSave: (path: string, value: unknown) => Promise<void> }> = ({ config, onSave }) => {
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();
  const acp = (config.acp || {}) as AnyConfig;

  const dispatch = (typeof acp.dispatch === 'object' && acp.dispatch !== null) ? acp.dispatch as AnyConfig : {};

  useEffect(() => {
    form.setFieldsValue({
      enabled: acp.enabled ?? false,
      dispatchEnabled: dispatch.enabled ?? false,
      backend: acp.backend ?? '',
      defaultAgent: acp.defaultAgent ?? '',
      allowedAgents: Array.isArray(acp.allowedAgents) ? (acp.allowedAgents as string[]).join(', ') : '',
    });
  }, [config]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const vals = form.getFieldsValue();
      let updated = { ...config };
      updated = setNestedValue(updated, 'acp.enabled', vals.enabled);
      updated = setNestedValue(updated, 'acp.dispatch', { enabled: vals.dispatchEnabled });
      updated = setNestedValue(updated, 'acp.backend', vals.backend);
      updated = setNestedValue(updated, 'acp.defaultAgent', vals.defaultAgent);
      const agents = vals.allowedAgents ? String(vals.allowedAgents).split(',').map((s: string) => s.trim()).filter(Boolean) : [];
      updated = setNestedValue(updated, 'acp.allowedAgents', agents);
      await onSave('', updated);
      message.success('ACP 设置已保存');
    } catch { message.error('保存失败'); }
    setSaving(false);
  };

  return (
    <GlassCard style={cardStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Title level={5} style={sectionTitle}>Agent Communication Protocol</Title>
        <SaveButton onClick={handleSave} loading={saving} />
      </div>
      <Form form={form} layout="vertical">
        <Form.Item name="enabled" label={<span style={labelStyle}>启用 ACP</span>} valuePropName="checked">
          <Switch />
        </Form.Item>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
          <Form.Item name="dispatchEnabled" label={<span style={labelStyle}>Dispatch 启用</span>} valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="backend" label={<span style={labelStyle}>Backend</span>}>
            <Input />
          </Form.Item>
          <Form.Item name="defaultAgent" label={<span style={labelStyle}>默认 Agent</span>}>
            <Input />
          </Form.Item>
          <Form.Item name="allowedAgents" label={<span style={labelStyle}>允许的 Agents (逗号分隔)</span>}>
            <Input />
          </Form.Item>
        </div>
      </Form>
    </GlassCard>
  );
};

// ─── Auth Tab ───
const AuthTab: React.FC<{ config: AnyConfig; onSave: (path: string, value: unknown) => Promise<void> }> = ({ config, onSave }) => {
  const [saving, setSaving] = useState(false);
  const auth = (config.auth || {}) as AnyConfig;
  const profiles: AnyConfig[] = Array.isArray(auth.profiles) ? (auth.profiles as AnyConfig[]) : [];
  const [editProfile, setEditProfile] = useState<AnyConfig | null>(null);
  const [profileForm] = Form.useForm();

  const handleProfileSave = async () => {
    try {
      const vals = profileForm.getFieldsValue();
      const updated = JSON.parse(JSON.stringify(config));
      if (!updated.auth) updated.auth = {};
      if (!Array.isArray(updated.auth.profiles)) updated.auth.profiles = [];
      const profile: AnyConfig = { name: vals.name, token: vals.token };
      if (vals.endpoint) profile.endpoint = vals.endpoint;
      const idx = updated.auth.profiles.findIndex((p: AnyConfig) => p.name === editProfile?.name);
      if (idx >= 0) updated.auth.profiles[idx] = profile;
      else updated.auth.profiles.push(profile);
      await onSave('', updated);
      message.success('认证配置已保存');
      setEditProfile(null);
    } catch { message.error('保存失败'); }
  };

  const handleProfileDelete = async (name: string) => {
    const updated = JSON.parse(JSON.stringify(config));
    if (updated.auth?.profiles) {
      updated.auth.profiles = (updated.auth.profiles as AnyConfig[]).filter((p) => p.name !== name);
      await onSave('', updated);
      message.success('已删除');
    }
  };

  return (
    <GlassCard style={cardStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={5} style={sectionTitle}>认证配置</Title>
        <Button icon={<PlusOutlined />} onClick={() => { setEditProfile({}); profileForm.resetFields(); }}>添加</Button>
      </div>
      {profiles.length === 0 ? <Empty description="暂无认证配置" /> : (
        <div style={{ display: 'grid', gap: 12 }}>
          {profiles.map((p, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'rgba(255,255,255,0.03)', borderRadius: 8 }}>
              <div>
                <Text strong style={{ color: 'var(--text-primary)' }}>{p.name as string}</Text>
                {p.endpoint && <Text style={{ color: 'var(--text-secondary)', marginLeft: 12, fontSize: 12 }}>{p.endpoint as string}</Text>}
              </div>
              <Space>
                <Input.Password value={String(p.token ?? '')} readOnly style={{ width: 200 }} />
                <Button type="text" size="small" icon={<EditOutlined />} onClick={() => {
                  setEditProfile(p);
                  profileForm.setFieldsValue(p);
                }} />
                <Popconfirm title="确定删除?" onConfirm={() => handleProfileDelete(p.name as string)}>
                  <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              </Space>
            </div>
          ))}
        </div>
      )}
      <Modal title="编辑认证" open={!!editProfile} onCancel={() => setEditProfile(null)} onOk={handleProfileSave} okText="保存" cancelText="取消">
        <Form form={profileForm} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="token" label="Token">
            <Input.Password />
          </Form.Item>
          <Form.Item name="endpoint" label="Endpoint">
            <Input placeholder="https://..." />
          </Form.Item>
        </Form>
      </Modal>
    </GlassCard>
  );
};

// ─── Skills Tab ───
const SkillsTab: React.FC<{ config: AnyConfig; onSave: (path: string, value: unknown) => Promise<void> }> = ({ config, onSave }) => {
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();
  const skills = (config.skills || {}) as AnyConfig;
  const install = (skills.install || {}) as AnyConfig;
  const entries = (skills.entries || {}) as AnyConfig;
  const [localEntries, setLocalEntries] = useState<AnyConfig>({});

  useEffect(() => {
    form.setFieldsValue({ nodeManager: install.nodeManager ?? 'npm' });
    setLocalEntries(entries);
  }, [config]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const vals = form.getFieldsValue();
      let updated = { ...config };
      updated = setNestedValue(updated, 'skills.install.nodeManager', vals.nodeManager);
      updated = setNestedValue(updated, 'skills.entries', localEntries);
      await onSave('', updated);
      message.success('技能设置已保存');
    } catch { message.error('保存失败'); }
    setSaving(false);
  };

  return (
    <GlassCard style={cardStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Title level={5} style={sectionTitle}>技能配置</Title>
        <SaveButton onClick={handleSave} loading={saving} />
      </div>
      <Form form={form} layout="vertical">
        <Form.Item name="nodeManager" label={<span style={labelStyle}>Node 包管理器</span>}>
          <Select style={{ width: 200 }}>
            <Select.Option value="npm">npm</Select.Option>
            <Select.Option value="yarn">yarn</Select.Option>
            <Select.Option value="pnpm">pnpm</Select.Option>
            <Select.Option value="bun">bun</Select.Option>
          </Select>
        </Form.Item>
      </Form>
      {Object.keys(localEntries).length > 0 && (
        <>
          <Divider style={{ borderColor: 'rgba(255,255,255,0.06)' }} />
          <Title level={5} style={{ ...sectionTitle, fontSize: 14 }}>已安装技能</Title>
          <div style={{ display: 'grid', gap: 8 }}>
            {Object.entries(localEntries).map(([name, cfg]) => (
              <div key={name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: 8 }}>
                <Text style={{ color: 'var(--text-primary)' }}>{name}</Text>
                <Text style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                  {typeof cfg === 'object' && cfg !== null ? JSON.stringify(cfg) : String(cfg)}
                </Text>
              </div>
            ))}
          </div>
        </>
      )}
    </GlassCard>
  );
};

// ─── Update Tab ───
const UpdateTab: React.FC = () => {
  const [status, setStatus] = useState<AnyConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getUpdateStatus();
      setStatus(data);
    } catch { setStatus(null); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchStatus(); }, [fetchStatus]);

  const handleUpdate = async () => {
    setUpdating(true);
    try {
      const result = await performUpdate();
      if (result.ok) {
        message.success(`更新成功: ${result.oldVersion} → ${result.newVersion}`);
        fetchStatus();
      } else {
        message.error('更新失败');
      }
    } catch { message.error('更新出错'); }
    setUpdating(false);
  };

  if (loading) return <GlassCard style={cardStyle}><Spin /></GlassCard>;

  const availability = (status?.availability || {}) as AnyConfig;
  const updateInfo = (status?.update || {}) as AnyConfig;
  const currentVersion = (status?.currentVersion ?? updateInfo?.registry?.currentVersion ?? '—') as string;
  const latestVersion = (availability?.latestVersion ?? updateInfo?.registry?.latestVersion ?? '未知') as string;
  const channelObj = status?.channel;
  const channelLabel = (typeof channelObj === 'string' ? channelObj : channelObj?.label ?? channelObj?.value ?? 'stable') as string;
  const available = !!(availability?.available ?? availability?.hasRegistryUpdate);

  return (
    <GlassCard style={cardStyle}>
      <Title level={5} style={sectionTitle}>版本更新</Title>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 24 }}>
        <div style={{ padding: 16, background: 'rgba(255,255,255,0.03)', borderRadius: 8, textAlign: 'center' }}>
          <div style={labelStyle}>当前版本</div>
          <Text strong style={{ color: 'var(--text-primary)', fontSize: 18 }}>{currentVersion}</Text>
        </div>
        <div style={{ padding: 16, background: 'rgba(255,255,255,0.03)', borderRadius: 8, textAlign: 'center' }}>
          <div style={labelStyle}>最新版本</div>
          <Text strong style={{ color: available ? '#00c853' : 'var(--text-primary)', fontSize: 18 }}>{latestVersion}</Text>
        </div>
        <div style={{ padding: 16, background: 'rgba(255,255,255,0.03)', borderRadius: 8, textAlign: 'center' }}>
          <div style={labelStyle}>更新渠道</div>
          <Tag color="blue" style={{ fontSize: 14 }}>{channelLabel}</Tag>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 12 }}>
        <Button icon={<ReloadOutlined />} onClick={fetchStatus} loading={loading}>检查更新</Button>
        {available && (
          <Button type="primary" icon={<CloudDownloadOutlined />} onClick={handleUpdate} loading={updating}
            style={{ background: '#00c853', borderColor: '#00c853' }}>
            立即更新
          </Button>
        )}
        {!available && !loading && (
          <Text style={{ color: 'var(--text-secondary)', lineHeight: '32px' }}>已是最新版本</Text>
        )}
      </div>
    </GlassCard>
  );
};

// ─── Language & Appearance Tab ───
const LangTab: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [currentLang, setCurrentLang] = useState(i18n.language);

  const languages = [
    { value: 'zh-CN', label: '简体中文', flag: '🇨🇳', desc: 'Simplified Chinese' },
    { value: 'zh-TW', label: '繁體中文', flag: '🇹🇼', desc: 'Traditional Chinese' },
    { value: 'en', label: 'English', flag: '🇺🇸', desc: 'English (US)' },
  ];

  const handleLangChange = (lang: string) => {
    setCurrentLang(lang);
    i18n.changeLanguage(lang);
    message.success(lang === 'zh-CN' ? '语言已切换为简体中文' : lang === 'zh-TW' ? '語言已切換為繁體中文' : 'Language switched to English');
  };

  return (
    <GlassCard style={cardStyle}>
      <Title level={5} style={sectionTitle}>
        <GlobalOutlined style={{ marginRight: 8, color: '#0070f3' }} />
        {t('settings.general')} — {t('menu.settings')}
      </Title>
      <Text style={{ color: 'var(--text-secondary)', fontSize: 13, display: 'block', marginBottom: 24 }}>
        {i18n.language === 'zh-CN' ? '选择界面显示语言' : i18n.language === 'zh-TW' ? '選擇介面顯示語言' : 'Choose your interface language'}
      </Text>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        {languages.map(lang => (
          <div
            key={lang.value}
            onClick={() => handleLangChange(lang.value)}
            style={{
              padding: '20px 24px',
              borderRadius: 14,
              border: `2px solid ${currentLang === lang.value ? '#0070f3' : 'rgba(255,255,255,0.08)'}`,
              background: currentLang === lang.value ? 'rgba(0,112,243,0.12)' : 'rgba(255,255,255,0.03)',
              cursor: 'pointer',
              transition: 'all 0.18s ease',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <span style={{ fontSize: 36 }}>{lang.flag}</span>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontWeight: 700, fontSize: 15, color: currentLang === lang.value ? '#60a5fa' : 'var(--text-primary)' }}>
                {lang.label}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{lang.desc}</div>
            </div>
            {currentLang === lang.value && (
              <Tag color="blue" style={{ border: 'none', borderRadius: 8, fontSize: 11 }}>
                {i18n.language === 'zh-CN' ? '当前' : i18n.language === 'zh-TW' ? '目前' : 'Active'}
              </Tag>
            )}
          </div>
        ))}
      </div>
    </GlassCard>
  );
};

// ─── Main Settings Page ───
export const Settings: React.FC = () => {
  const { t } = useTranslation();
  const [config, setConfig] = useState<AnyConfig | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchConfig = useCallback(async () => {
    try {
      const data = await getConfig();
      if (data && !(data as AnyConfig).error) setConfig(data);
      else setConfig({});
    } catch { setConfig({}); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchConfig(); }, [fetchConfig]);

  const handleSave = async (_path: string, fullConfig: unknown) => {
    await writeFullConfig(fullConfig as object);
    setConfig(fullConfig as AnyConfig);
  };

  if (loading) return <PageSkeleton statCards={3} blocks={2} />;

  if (!config) return (
    <div style={{ padding: '0 4px' }}>
      <GlassCard style={cardStyle}>
        <Empty description={t('settings.cannotLoadConfig')} />
        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <Button onClick={fetchConfig} icon={<ReloadOutlined />}>{t('common.retry')}</Button>
        </div>
      </GlassCard>
    </div>
  );

  const tabItems = [
    { key: 'lang', label: <span><GlobalOutlined /> {t('settings.language')}</span>, children: <LangTab /> },
    { key: 'general', label: <span><SettingOutlined /> {t('settings.general')}</span>, children: <GeneralTab config={config} onSave={handleSave} /> },
    { key: 'models', label: <span><ApiOutlined /> {t('settings.models')}</span>, children: <ModelsTab config={config} onSave={handleSave} /> },
    { key: 'agents', label: <span><RobotOutlined /> {t('settings.agents')}</span>, children: <AgentsTab config={config} onSave={handleSave} /> },
    { key: 'channels', label: <span><LinkOutlined /> {t('settings.channels')}</span>, children: <ChannelsTab config={config} onSave={handleSave} /> },
    { key: 'bindings', label: <span><NodeIndexOutlined /> {t('settings.bindings')}</span>, children: <BindingsTab config={config} onSave={handleSave} /> },
    { key: 'tools', label: <span><ToolOutlined /> {t('settings.tools')}</span>, children: <ToolsTab config={config} onSave={handleSave} /> },
    { key: 'hooks', label: <span><ThunderboltOutlined /> {t('settings.hooks')}</span>, children: <HooksTab config={config} onSave={handleSave} /> },
    { key: 'plugins', label: <span><AppstoreOutlined /> {t('settings.plugins')}</span>, children: <PluginsTab config={config} onSave={handleSave} /> },
    { key: 'acp', label: <span><SafetyOutlined /> ACP</span>, children: <ACPTab config={config} onSave={handleSave} /> },
    { key: 'auth', label: <span><UserOutlined /> {t('settings.auth')}</span>, children: <AuthTab config={config} onSave={handleSave} /> },
    { key: 'skills', label: <span><BulbOutlined /> {t('settings.skills')}</span>, children: <SkillsTab config={config} onSave={handleSave} /> },
    { key: 'update', label: <span><CloudUploadOutlined /> {t('settings.update')}</span>, children: <UpdateTab /> },
  ];

  return (
    <div style={{ padding: '0 4px' }}>
      <GlassCard style={{ padding: '16px 24px', marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Title level={5} style={{ color: 'var(--text-primary)', margin: 0 }}>
            <SettingOutlined style={{ marginRight: 8, color: '#0070f3' }} />
            {t('settings.title')}
          </Title>
          <Button icon={<ReloadOutlined />} onClick={fetchConfig}>{t('settings.refreshConfig')}</Button>
        </div>
      </GlassCard>
      <Tabs
        items={tabItems}
        tabPosition="left"
        style={{ minHeight: 500 }}
        tabBarStyle={{ width: 140 }}
      />
    </div>
  );
};
