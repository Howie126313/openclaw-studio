import React, { useState } from 'react';
import { Typography, Row, Col, Tag, Table, Space, Button, Popconfirm, message } from 'antd';
import {
  CloudServerOutlined, CheckCircleOutlined, StarOutlined,
  PlusOutlined, EditOutlined, DeleteOutlined,
} from '@ant-design/icons';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';
import { ModelFormModal } from '@openclaw-dash/ui/components/ModelFormModal';
import type { ModelFormData } from '@openclaw-dash/ui/components/ModelFormModal';
import { usePolling } from '@openclaw-dash/ui/hooks/usePolling';
import { getModels, deleteCustomModel } from '@openclaw-dash/api-client';
import type { ModelInfo } from '@openclaw-dash/api-client';

const { Title, Text } = Typography;

const formatCtx = (n: number) => `${(n / 1000).toFixed(0)}k`;

export const Models: React.FC = () => {
  const { data: modelsData, refresh } = usePolling(getModels, 30000);
  const models = modelsData?.models || [];
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [editData, setEditData] = useState<Partial<ModelFormData> | null>(null);

  const handleAdd = () => {
    setEditData(null);
    setModalMode('add');
    setModalOpen(true);
  };

  const handleEdit = (model: ModelInfo) => {
    const alias = model.tags?.find((t: string) => t.startsWith('alias:'))?.replace('alias:', '') || '';
    setEditData({
      key: model.key,
      name: model.name,
      provider: (model as any).provider || model.key.split('/')[0] || '',
      contextWindow: model.contextWindow,
      input: model.input,
      alias,
      available: model.available,
    });
    setModalMode('edit');
    setModalOpen(true);
  };

  const handleDelete = async (key: string) => {
    try {
      const res = await deleteCustomModel(key);
      if (res.ok) {
        message.success('模型已删除');
        refresh();
      } else {
        message.error(res.error || '删除失败');
      }
    } catch {
      message.error('删除失败');
    }
  };

  const columns = [
    {
      title: '模型',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: ModelInfo) => (
        <div>
          <div style={{ fontWeight: 600 }}>{name}</div>
          <div style={{ fontSize: 12, color: '#8b8ba3', fontFamily: 'monospace' }}>{record.key}</div>
        </div>
      ),
    },
    {
      title: '提供商',
      key: 'provider',
      render: (_: unknown, record: ModelInfo) => {
        const prov = (record as any).provider || record.key.split('/')[0] || '';
        return (
          <Tag style={{ borderRadius: 6, border: 'none', background: 'rgba(0,112,243,0.1)', color: '#0070f3' }}>
            {prov}
          </Tag>
        );
      },
    },
    {
      title: '输入类型',
      dataIndex: 'input',
      key: 'input',
    },
    {
      title: '上下文窗口',
      dataIndex: 'contextWindow',
      key: 'contextWindow',
      render: (v: number) => formatCtx(v),
    },
    {
      title: '别名',
      key: 'alias',
      render: (_: unknown, record: ModelInfo) => {
        const alias = record.tags?.find((t: string) => t.startsWith('alias:'))?.replace('alias:', '');
        return alias ? <Tag color="purple" style={{ borderRadius: 6, border: 'none' }}>{alias}</Tag> : '-';
      },
    },
    {
      title: '状态',
      key: 'status',
      render: (_: unknown, record: ModelInfo) => (
        <Space>
          {record.tags?.includes('default') && (
            <Tag icon={<StarOutlined />} color="gold" style={{ borderRadius: 6, border: 'none' }}>默认</Tag>
          )}
          <Tag
            icon={<CheckCircleOutlined />}
            color={record.available ? 'green' : 'red'}
            style={{ borderRadius: 6, border: 'none' }}
          >
            {record.available ? '可用' : '不可用'}
          </Tag>
          {(record as any).custom && (
            <Tag style={{ borderRadius: 6, border: 'none', background: 'rgba(255,255,255,0.06)', color: '#8b8ba3' }}>自定义</Tag>
          )}
        </Space>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 100,
      render: (_: unknown, record: ModelInfo) => (
        (record as any).custom ? (
          <Space>
            <Button type="text" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)} style={{ color: '#60a5fa' }} />
            <Popconfirm title="确认删除此模型？" onConfirm={() => handleDelete(record.key)} okText="删除" cancelText="取消">
              <Button type="text" size="small" icon={<DeleteOutlined />} style={{ color: '#ff3b30' }} />
            </Popconfirm>
          </Space>
        ) : (
          <Text style={{ color: '#5b5b73', fontSize: 11 }}>CLI 管理</Text>
        )
      ),
    },
  ];

  return (
    <div style={{ padding: '0 4px' }}>
      {/* Model Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        {models.map((model) => {
          const alias = model.tags?.find((t: string) => t.startsWith('alias:'))?.replace('alias:', '') || '';
          const isDefault = model.tags?.includes('default');
          return (
            <Col xs={24} sm={8} key={model.key}>
              <GlassCard
                style={{ padding: 24, cursor: 'pointer' }}
                glow={isDefault ? 'blue' : 'purple'}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 600 }}>{model.name}</div>
                    <div style={{ fontSize: 13, color: '#8b8ba3', marginTop: 4 }}>
                      {(model as any).provider || model.key.split('/')[0]}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {isDefault && <StarOutlined style={{ color: '#ffd700', fontSize: 20 }} />}
                    {(model as any).custom && <Tag style={{ border: 'none', borderRadius: 6, background: 'rgba(124,58,237,0.15)', color: '#a78bfa', fontSize: 10 }}>自定义</Tag>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Tag style={{ borderRadius: 6, background: 'rgba(255,255,255,0.06)', border: 'none', color: '#e4e4ec' }}>{model.input}</Tag>
                  <Tag style={{ borderRadius: 6, background: 'rgba(255,255,255,0.06)', border: 'none', color: '#e4e4ec' }}>{formatCtx(model.contextWindow)} ctx</Tag>
                  {alias && <Tag color="purple" style={{ borderRadius: 6, border: 'none' }}>{alias}</Tag>}
                </div>
              </GlassCard>
            </Col>
          );
        })}

        {/* Add model card */}
        <Col xs={24} sm={8}>
          <div
            onClick={handleAdd}
            className="glass-card"
            style={{
              padding: 24, cursor: 'pointer', height: '100%', minHeight: 120,
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              borderRadius: 14, border: '2px dashed rgba(255,255,255,0.08)',
              color: '#5b5b73', transition: 'all 0.2s',
            }}
          >
            <PlusOutlined style={{ fontSize: 28, marginBottom: 8 }} />
            <span style={{ fontWeight: 600 }}>添加模型</span>
          </div>
        </Col>
      </Row>

      {/* Model Table */}
      <GlassCard style={{ padding: 24, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Title level={5} style={{ color: '#e4e4ec', margin: 0 }}>
            <CloudServerOutlined style={{ marginRight: 8, color: '#0070f3' }} />
            模型列表
          </Title>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd} size="small"
            style={{ borderRadius: 8, background: '#0070f3', border: 'none' }}>
            添加
          </Button>
        </div>
        <Table
          columns={columns}
          dataSource={models}
          pagination={false}
          size="small"
          rowKey="key"
        />
      </GlassCard>

      <ModelFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={refresh}
        initialData={editData}
        mode={modalMode}
      />
    </div>
  );
};
