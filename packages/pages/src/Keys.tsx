import React, { useState } from 'react';
import {
  Typography, Row, Col, Input, Button, Tag, Spin, message,
  Empty, Modal, Form, Select, Popconfirm, List, Badge
} from 'antd';
import {
  KeyOutlined, EyeOutlined, EyeInvisibleOutlined,
  PlusOutlined, DeleteOutlined, EditOutlined, SafetyOutlined,
  CloudOutlined, SearchOutlined, ToolOutlined
} from '@ant-design/icons';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';
import { usePolling } from '@openclaw-dash/ui/hooks/usePolling';
import { getKeys, updateKey, type KeyEntry } from '@openclaw-dash/api-client';

const { Title, Text } = Typography;
const { Option } = Select;

// Provider presets for adding new keys
const PROVIDER_PRESETS = [
  { value: 'openai', label: 'OpenAI', category: 'model', baseUrl: 'https://api.openai.com/v1' },
  { value: 'anthropic', label: 'Anthropic', category: 'model', baseUrl: 'https://api.anthropic.com/v1' },
  { value: 'moonshot', label: 'Moonshot (Kimi)', category: 'model', baseUrl: 'https://api.moonshot.cn/v1' },
  { value: 'deepseek', label: 'DeepSeek', category: 'model', baseUrl: 'https://api.deepseek.com/v1' },
  { value: 'brave', label: 'Brave Search', category: 'search' },
  { value: 'serpapi', label: 'SerpAPI', category: 'search' },
  { value: 'custom', label: '自定义技能', category: 'skill' },
];

// Icon mapping
const getCategoryIcon = (category: string) => {
  switch (category) {
    case 'model': return <CloudOutlined style={{ color: '#0070f3' }} />;
    case 'search': return <SearchOutlined style={{ color: '#00c853' }} />;
    case 'skill': return <ToolOutlined style={{ color: '#ff9500' }} />;
    case 'gateway': return <SafetyOutlined style={{ color: '#7c3aed' }} />;
    default: return <KeyOutlined style={{ color: '#8b8ba3' }} />;
  }
};

const getCategoryColor = (category: string) => {
  switch (category) {
    case 'model': return '#0070f3';
    case 'search': return '#00c853';
    case 'skill': return '#ff9500';
    case 'gateway': return '#7c3aed';
    default: return '#8b8ba3';
  }
};

const getCategoryLabel = (category: string) => {
  switch (category) {
    case 'model': return '模型提供商';
    case 'search': return '搜索服务';
    case 'skill': return '技能';
    case 'gateway': return '网关';
    default: return '其他';
  }
};

export const Keys: React.FC = () => {
  const { data, loading, refresh } = usePolling(getKeys, 60000);
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<KeyEntry | null>(null);
  const [addForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [submitLoading, setSubmitLoading] = useState(false);

  const keys = data?.keys || [];

  // Group keys by category
  const groupedKeys = keys.reduce((acc, key) => {
    if (!acc[key.category]) acc[key.category] = [];
    acc[key.category].push(key);
    return acc;
  }, {} as Record<string, KeyEntry[]>);

  const toggleVis = (id: string) => setVisible(p => ({ ...p, [id]: !p[id] }));

  const handleAdd = async () => {
    try {
      const values = await addForm.validateFields();
      setSubmitLoading(true);

      const preset = PROVIDER_PRESETS.find(p => p.value === values.provider);
      const result = await updateKey({
        action: 'add',
        provider: values.provider,
        key: values.key,
        category: preset?.category || 'skill',
        baseUrl: values.baseUrl || preset?.baseUrl,
      });

      if (result.error) {
        message.error(result.error);
      } else {
        message.success('密钥已添加');
        setAddModalOpen(false);
        addForm.resetFields();
        refresh();
      }
    } catch (e) {
      // validation error
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleEdit = (keyEntry: KeyEntry) => {
    setEditingKey(keyEntry);
    editForm.setFieldsValue({
      key: keyEntry.fullKey || '',
      provider: keyEntry.provider,
    });
    setEditModalOpen(true);
  };

  const handleUpdate = async () => {
    if (!editingKey) return;
    try {
      const values = await editForm.validateFields();
      setSubmitLoading(true);

      const result = await updateKey({
        action: 'update',
        id: editingKey.id,
        provider: editingKey.provider,
        key: values.key,
        category: editingKey.category,
        baseUrl: editingKey.baseUrl,
      });

      if (result.error) {
        message.error(result.error);
      } else {
        message.success('密钥已更新');
        setEditModalOpen(false);
        setEditingKey(null);
        editForm.resetFields();
        refresh();
      }
    } catch (e) {
      // validation error
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const result = await updateKey({ action: 'delete', id });
    if (result.error) {
      message.error(result.error);
    } else {
      message.success('密钥已删除');
      refresh();
    }
  };

  // Validate key format
  const validateKey = (_: unknown, value: string) => {
    if (!value || value.length < 8) {
      return Promise.reject(new Error('密钥长度至少需要 8 位'));
    }
    if (!/^[a-zA-Z0-9_\-./:=]+$/.test(value)) {
      return Promise.reject(new Error('密钥格式无效'));
    }
    return Promise.resolve();
  };

  return (
    <div style={{ padding: '0 4px' }}>
      {/* Header */}
      <GlassCard style={{ padding: 24, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <Title level={5} style={{ color: '#e4e4ec', margin: 0, marginBottom: 8 }}>
              <SafetyOutlined style={{ marginRight: 8, color: '#ff9500' }} />
              密钥管理
            </Title>
            <Text style={{ color: '#8b8ba3', fontSize: 13 }}>
              管理 API 密钥和渠道凭据。敏感值默认隐藏，完整密钥仅在编辑时可见。
            </Text>
          </div>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setAddModalOpen(true)}
          >
            添加密钥
          </Button>
        </div>

        {/* Stats */}
        <Row gutter={16} style={{ marginTop: 16 }}>
          <Col>
            <Badge count={keys.length} color="#0070f3">
              <Tag color="blue">总密钥</Tag>
            </Badge>
          </Col>
          <Col>
            <Badge count={groupedKeys.model?.length || 0} color="#00c853">
              <Tag color="green">模型</Tag>
            </Badge>
          </Col>
          <Col>
            <Badge count={groupedKeys.search?.length || 0} color="#ff9500">
              <Tag color="orange">搜索</Tag>
            </Badge>
          </Col>
          <Col>
            <Badge count={groupedKeys.skill?.length || 0} color="#7c3aed">
              <Tag color="purple">技能</Tag>
            </Badge>
          </Col>
        </Row>
      </GlassCard>

      {/* Keys List */}
      {loading && !data ? (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <Spin size="large" />
        </div>
      ) : keys.length === 0 ? (
        <GlassCard style={{ padding: 40, textAlign: 'center' }}>
          <Empty description="暂无密钥配置" />
        </GlassCard>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {['model', 'search', 'skill', 'gateway'].map(category => {
            const categoryKeys = groupedKeys[category];
            if (!categoryKeys?.length) return null;

            return (
              <GlassCard key={category} style={{ padding: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                  {getCategoryIcon(category)}
                  <Text style={{ fontWeight: 600, fontSize: 15, color: getCategoryColor(category) }}>
                    {getCategoryLabel(category)}
                  </Text>
                  <Tag style={{ marginLeft: 8 }}>{categoryKeys.length}</Tag>
                </div>

                <List
                  dataSource={categoryKeys}
                  renderItem={(keyEntry) => (
                    <List.Item
                      style={{
                        padding: '12px 0',
                        borderBottom: '1px solid rgba(255,255,255,0.04)',
                      }}
                      actions={[
                        <Button
                          key="view"
                          type="text"
                          icon={visible[keyEntry.id] ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                          onClick={() => toggleVis(keyEntry.id)}
                          style={{ color: '#8b8ba3' }}
                        />,
                        <Button
                          key="edit"
                          type="text"
                          icon={<EditOutlined />}
                          onClick={() => handleEdit(keyEntry)}
                          style={{ color: '#0070f3' }}
                        />,
                        <Popconfirm
                          key="delete"
                          title="确认删除此密钥？"
                          onConfirm={() => handleDelete(keyEntry.id)}
                          okText="删除"
                          cancelText="取消"
                          okButtonProps={{ danger: true }}
                        >
                          <Button
                            type="text"
                            icon={<DeleteOutlined />}
                            danger
                          />
                        </Popconfirm>,
                      ]}
                    >
                      <List.Item.Meta
                        title={
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <Text style={{ fontWeight: 500 }}>{keyEntry.name}</Text>
                            <Tag
                              style={{
                                borderRadius: 6,
                                border: 'none',
                                background: `${getCategoryColor(keyEntry.category)}20`,
                                color: getCategoryColor(keyEntry.category),
                                fontSize: 11,
                              }}
                            >
                              {keyEntry.provider}
                            </Tag>
                          </div>
                        }
                        description={
                          <div style={{ marginTop: 4 }}>
                            <Text
                              code
                              style={{
                                background: 'rgba(0,0,0,0.3)',
                                padding: '4px 8px',
                                borderRadius: 4,
                                fontFamily: 'monospace',
                                fontSize: 13,
                                color: visible[keyEntry.id] ? '#e4e4ec' : '#8b8ba3',
                              }}
                            >
                              {visible[keyEntry.id]
                                ? keyEntry.fullKey || keyEntry.key
                                : keyEntry.key}
                            </Text>
                            {keyEntry.baseUrl && (
                              <div style={{ marginTop: 4 }}>
                                <Text type="secondary" style={{ fontSize: 12 }}>
                                  API: {keyEntry.baseUrl}
                                </Text>
                              </div>
                            )}
                          </div>
                        }
                      />
                    </List.Item>
                  )}
                />
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* Add Modal */}
      <Modal
        title="添加 API 密钥"
        open={addModalOpen}
        onCancel={() => {
          setAddModalOpen(false);
          addForm.resetFields();
        }}
        onOk={handleAdd}
        confirmLoading={submitLoading}
        okText="添加"
        cancelText="取消"
        style={{ background: 'rgba(22,22,35,0.95)', backdropFilter: 'blur(var(--blur))' }}
      >
        <Form form={addForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="provider"
            label="提供商"
            rules={[{ required: true, message: '请选择提供商' }]}
          >
            <Select placeholder="选择提供商">
              {PROVIDER_PRESETS.map(preset => (
                <Option key={preset.value} value={preset.value}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {getCategoryIcon(preset.category!)}
                    {preset.label}
                  </div>
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="key"
            label="API Key"
            rules={[{ required: true, message: '请输入 API Key' }, { validator: validateKey }]}
          >
            <Input.Password
              placeholder="sk-..."
              style={{ fontFamily: 'monospace' }}
              iconRender={visible => visible ? <EyeOutlined /> : <EyeInvisibleOutlined />}
            />
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) => prev.provider !== curr.provider}
          >
            {({ getFieldValue }) => {
              const provider = getFieldValue('provider');
              const preset = PROVIDER_PRESETS.find(p => p.value === provider);
              if (!preset?.baseUrl) return null;
              return (
                <Form.Item
                  name="baseUrl"
                  label="Base URL (可选)"
                  initialValue={preset.baseUrl}
                >
                  <Input placeholder={preset.baseUrl} style={{ fontFamily: 'monospace' }} />
                </Form.Item>
              );
            }}
          </Form.Item>
        </Form>
      </Modal>

      {/* Edit Modal */}
      <Modal
        title="编辑 API 密钥"
        open={editModalOpen}
        onCancel={() => {
          setEditModalOpen(false);
          setEditingKey(null);
          editForm.resetFields();
        }}
        onOk={handleUpdate}
        confirmLoading={submitLoading}
        okText="保存"
        cancelText="取消"
        style={{ background: 'rgba(22,22,35,0.95)', backdropFilter: 'blur(var(--blur))' }}
      >
        <Form form={editForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item label="提供商">
            <Input value={editingKey?.name} disabled style={{ fontFamily: 'monospace' }} />
          </Form.Item>

          <Form.Item
            name="key"
            label="API Key"
            rules={[{ required: true, message: '请输入 API Key' }, { validator: validateKey }]}
          >
            <Input.Password
              placeholder="输入新的 API Key"
              style={{ fontFamily: 'monospace' }}
              iconRender={visible => visible ? <EyeOutlined /> : <EyeInvisibleOutlined />}
            />
          </Form.Item>

          {editingKey?.baseUrl && (
            <Form.Item label="Base URL">
              <Input value={editingKey.baseUrl} disabled style={{ fontFamily: 'monospace' }} />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  );
};
