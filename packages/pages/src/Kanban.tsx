import React, { useState, useCallback, useRef } from 'react';
import { Typography, Input, Button, Popconfirm, message } from 'antd';
import {
  PlusOutlined,
  DeleteOutlined,
  EditOutlined,
  CheckOutlined,
  CloseOutlined,
  ProjectOutlined,
} from '@ant-design/icons';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';
import { PageSkeleton } from '@openclaw-dash/ui/components/PageSkeleton';
import { usePolling } from '@openclaw-dash/ui/hooks/usePolling';

const { Title, Text } = Typography;

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5181';

interface KanbanCard {
  id: string;
  title: string;
  createdAt: number;
}

interface KanbanData {
  columns: {
    todo: KanbanCard[];
    inProgress: KanbanCard[];
    done: KanbanCard[];
  };
}

type ColumnKey = 'todo' | 'inProgress' | 'done';

const COLUMN_META: Record<ColumnKey, { label: string; color: string; glow: 'blue' | 'orange' | 'green' }> = {
  todo: { label: '待做', color: '#0070f3', glow: 'blue' },
  inProgress: { label: '进行中', color: '#ff9500', glow: 'orange' },
  done: { label: '已完成', color: '#00c853', glow: 'green' },
};

const COLUMN_ORDER: ColumnKey[] = ['todo', 'inProgress', 'done'];

async function fetchKanban(): Promise<KanbanData> {
  const res = await fetch(`${API_BASE}/api/kanban`);
  if (!res.ok) throw new Error('Failed to fetch kanban');
  return res.json();
}

async function saveKanban(data: KanbanData): Promise<void> {
  const res = await fetch(`${API_BASE}/api/kanban`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to save kanban');
}

export const Kanban: React.FC = () => {
  const { data, loading } = usePolling(fetchKanban, 30000);
  const [localData, setLocalData] = useState<KanbanData | null>(null);
  const [newCardText, setNewCardText] = useState<Record<ColumnKey, string>>({ todo: '', inProgress: '', done: '' });
  const [editingCard, setEditingCard] = useState<{ col: ColumnKey; id: string } | null>(null);
  const [editText, setEditText] = useState('');
  const dragItem = useRef<{ col: ColumnKey; id: string } | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ColumnKey | null>(null);

  // Use localData if we have unsaved changes, otherwise use polled data
  const kanban: KanbanData = localData || data || { columns: { todo: [], inProgress: [], done: [] } };

  const persist = useCallback(async (newData: KanbanData) => {
    setLocalData(newData);
    try {
      await saveKanban(newData);
    } catch {
      message.error('保存失败');
    }
  }, []);

  const addCard = useCallback((col: ColumnKey) => {
    const text = newCardText[col].trim();
    if (!text) return;
    const card: KanbanCard = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, title: text, createdAt: Date.now() };
    const newData: KanbanData = {
      columns: {
        ...kanban.columns,
        [col]: [...kanban.columns[col], card],
      },
    };
    setNewCardText(prev => ({ ...prev, [col]: '' }));
    persist(newData);
  }, [kanban, newCardText, persist]);

  const deleteCard = useCallback((col: ColumnKey, id: string) => {
    const newData: KanbanData = {
      columns: {
        ...kanban.columns,
        [col]: kanban.columns[col].filter(c => c.id !== id),
      },
    };
    persist(newData);
  }, [kanban, persist]);

  const saveEdit = useCallback(() => {
    if (!editingCard || !editText.trim()) { setEditingCard(null); return; }
    const { col, id } = editingCard;
    const newData: KanbanData = {
      columns: {
        ...kanban.columns,
        [col]: kanban.columns[col].map(c => c.id === id ? { ...c, title: editText.trim() } : c),
      },
    };
    setEditingCard(null);
    persist(newData);
  }, [editingCard, editText, kanban, persist]);

  // Drag handlers
  const handleDragStart = useCallback((col: ColumnKey, id: string) => {
    dragItem.current = { col, id };
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, col: ColumnKey) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverCol(col);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragOverCol(null);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, targetCol: ColumnKey) => {
    e.preventDefault();
    setDragOverCol(null);
    if (!dragItem.current) return;
    const { col: srcCol, id } = dragItem.current;
    if (srcCol === targetCol) return;

    const card = kanban.columns[srcCol].find(c => c.id === id);
    if (!card) return;

    const newData: KanbanData = {
      columns: {
        ...kanban.columns,
        [srcCol]: kanban.columns[srcCol].filter(c => c.id !== id),
        [targetCol]: [...kanban.columns[targetCol], card],
      },
    };
    dragItem.current = null;
    persist(newData);
  }, [kanban, persist]);

  if (loading && !data && !localData) {
    return <PageSkeleton />;
  }

  return (
    <div style={{ padding: '0 4px' }}>
      <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', gap: 12 }}>
        <ProjectOutlined style={{ fontSize: 24, color: '#7c3aed' }} />
        <Title level={4} style={{ color: '#e4e4ec', margin: 0 }}>任务看板</Title>
        <Text style={{ color: '#8b8ba3', fontSize: 13 }}>
          拖拽卡片在列之间移动
        </Text>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20, minHeight: 'calc(100vh - 200px)' }}>
        {COLUMN_ORDER.map(colKey => {
          const meta = COLUMN_META[colKey];
          const cards = kanban.columns[colKey] || [];
          const isOver = dragOverCol === colKey;

          return (
            <div
              key={colKey}
              onDragOver={(e) => handleDragOver(e, colKey)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, colKey)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              {/* Column header */}
              <GlassCard glow={meta.glow} style={{ padding: '14px 18px', minHeight: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', background: meta.color }} />
                    <Text style={{ fontWeight: 700, fontSize: 15, color: '#e4e4ec' }}>{meta.label}</Text>
                  </div>
                  <Text style={{
                    fontSize: 12,
                    color: meta.color,
                    background: `${meta.color}20`,
                    padding: '2px 10px',
                    borderRadius: 12,
                    fontWeight: 600,
                  }}>
                    {cards.length}
                  </Text>
                </div>
              </GlassCard>

              {/* Drop zone */}
              <div
                style={{
                  flex: 1,
                  minHeight: 200,
                  borderRadius: 16,
                  border: isOver ? `2px dashed ${meta.color}` : '2px dashed transparent',
                  background: isOver ? `${meta.color}08` : 'transparent',
                  transition: 'all 0.2s ease',
                  padding: 4,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                {/* Cards */}
                {cards.map(card => {
                  const isEditing = editingCard?.col === colKey && editingCard?.id === card.id;
                  return (
                    <div
                      key={card.id}
                      draggable={!isEditing}
                      onDragStart={() => handleDragStart(colKey, card.id)}
                      className="glass-card"
                      style={{
                        padding: '12px 16px',
                        borderRadius: 12,
                        cursor: isEditing ? 'default' : 'grab',
                        transition: 'transform 0.15s, box-shadow 0.15s',
                      }}
                      onMouseEnter={(e) => { if (!isEditing) (e.currentTarget.style.transform = 'translateY(-1px)'); }}
                      onMouseLeave={(e) => { (e.currentTarget.style.transform = 'none'); }}
                    >
                      {isEditing ? (
                        <div style={{ display: 'flex', gap: 8 }}>
                          <Input
                            size="small"
                            value={editText}
                            onChange={e => setEditText(e.target.value)}
                            onPressEnter={saveEdit}
                            autoFocus
                            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}
                          />
                          <Button type="text" size="small" icon={<CheckOutlined />} onClick={saveEdit} style={{ color: '#00c853' }} />
                          <Button type="text" size="small" icon={<CloseOutlined />} onClick={() => setEditingCard(null)} style={{ color: '#8b8ba3' }} />
                        </div>
                      ) : (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <Text style={{ color: '#e4e4ec', fontSize: 13, flex: 1, wordBreak: 'break-word' }}>{card.title}</Text>
                          <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                            <Button
                              type="text"
                              size="small"
                              icon={<EditOutlined style={{ fontSize: 12 }} />}
                              onClick={() => { setEditingCard({ col: colKey, id: card.id }); setEditText(card.title); }}
                              style={{ color: '#8b8ba3', width: 24, height: 24, minWidth: 24 }}
                            />
                            <Popconfirm
                              title="确定删除？"
                              onConfirm={() => deleteCard(colKey, card.id)}
                              okText="删除"
                              cancelText="取消"
                            >
                              <Button
                                type="text"
                                size="small"
                                icon={<DeleteOutlined style={{ fontSize: 12 }} />}
                                style={{ color: '#8b8ba3', width: 24, height: 24, minWidth: 24 }}
                              />
                            </Popconfirm>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Add card input */}
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <Input
                    size="small"
                    placeholder="添加卡片..."
                    value={newCardText[colKey]}
                    onChange={e => setNewCardText(prev => ({ ...prev, [colKey]: e.target.value }))}
                    onPressEnter={() => addCard(colKey)}
                    style={{
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: 8,
                    }}
                  />
                  <Button
                    size="small"
                    type="text"
                    icon={<PlusOutlined />}
                    onClick={() => addCard(colKey)}
                    style={{ color: meta.color }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
