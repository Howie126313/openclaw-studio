import React, { useEffect } from 'react';
import { Modal, Form, Input, InputNumber, Select, Switch, message } from 'antd';
import { CloudServerOutlined } from '@ant-design/icons';

export interface ModelFormData {
  key: string;
  name: string;
  provider: string;
  contextWindow: number;
  input: string;
  alias: string;
  available: boolean;
}

interface ModelFormModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialData?: Partial<ModelFormData> | null;
  mode: 'add' | 'edit';
}

const API_BASE = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) || '';

const PROVIDERS = [
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'openai', label: 'OpenAI' },
  { value: 'moonshot', label: 'Moonshot' },
  { value: 'google', label: 'Google' },
  { value: 'deepseek', label: 'DeepSeek' },
  { value: 'meta', label: 'Meta' },
  { value: 'other', label: '其他' },
];

export const ModelFormModal: React.FC<ModelFormModalProps> = ({ open, onClose, onSuccess, initialData, mode }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = React.useState(false);

  useEffect(() => {
    if (open && initialData) {
      form.setFieldsValue(initialData);
    } else if (open) {
      form.resetFields();
      form.setFieldsValue({ contextWindow: 128000, input: 'text', available: true });
    }
  }, [open, initialData, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);
      const action = mode === 'add' ? 'add' : 'update';
      const res = await fetch(`${API_BASE}/api/custom-models`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...values }),
      });
      const data = await res.json();
      if (data.ok) {
        message.success(mode === 'add' ? '模型已添加' : '模型已更新');
        onSuccess();
        onClose();
      } else {
        message.error(data.error || '操作失败');
      }
    } catch {
      // validation error
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      onOk={handleSubmit}
      confirmLoading={loading}
      title={
        <span>
          <CloudServerOutlined style={{ marginRight: 8, color: '#0070f3' }} />
          {mode === 'add' ? '添加模型' : '编辑模型'}
        </span>
      }
      okText={mode === 'add' ? '添加' : '保存'}
      cancelText="取消"
      width={520}
      destroyOnClose
      style={{
        background: '#12122a',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 16,
        overflow: 'hidden',
      }}
      styles={{
        body: { background: '#12122a' },
        header: { background: 'transparent', borderBottom: '1px solid rgba(255,255,255,0.06)' },
      }}
    >
      <Form
        form={form}
        layout="vertical"
        style={{ marginTop: 16 }}
      >
        <Form.Item
          name="key"
          label="模型 Key"
          rules={[{ required: true, message: '请输入模型 Key' }]}
          tooltip="格式如 provider/model-name"
        >
          <Input
            placeholder="anthropic/claude-opus-4-6"
            disabled={mode === 'edit'}
            style={{ borderRadius: 8 }}
          />
        </Form.Item>

        <Form.Item name="name" label="显示名称" rules={[{ required: true, message: '请输入名称' }]}>
          <Input placeholder="Claude Opus 4.6" style={{ borderRadius: 8 }} />
        </Form.Item>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Form.Item name="provider" label="提供商">
            <Select options={PROVIDERS} placeholder="选择提供商" style={{ borderRadius: 8 }} />
          </Form.Item>

          <Form.Item name="input" label="输入类型">
            <Select
              options={[
                { value: 'text', label: '文本' },
                { value: 'text+image', label: '文本+图片' },
                { value: 'text+image+audio', label: '多模态' },
              ]}
              style={{ borderRadius: 8 }}
            />
          </Form.Item>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Form.Item name="contextWindow" label="上下文窗口 (tokens)">
            <InputNumber
              min={1000}
              max={10000000}
              step={1000}
              style={{ width: '100%', borderRadius: 8 }}
              formatter={v => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
            />
          </Form.Item>

          <Form.Item name="alias" label="别名">
            <Input placeholder="opus4.6" style={{ borderRadius: 8 }} />
          </Form.Item>
        </div>

        <Form.Item name="available" label="可用状态" valuePropName="checked">
          <Switch checkedChildren="可用" unCheckedChildren="不可用" />
        </Form.Item>
      </Form>
    </Modal>
  );
};
