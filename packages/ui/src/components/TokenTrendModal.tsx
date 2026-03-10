import React, { useEffect, useState } from 'react';
import { Modal, Typography, Spin, Select } from 'antd';
import { BarChartOutlined, FireOutlined, CalendarOutlined } from '@ant-design/icons';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';

const { Title, Text } = Typography;

interface TokenDay {
  date: string;
  models: Record<string, { tokens: number }>;
  total: number;
}

interface TokenTrendModalProps {
  open: boolean;
  onClose: () => void;
  modelKey?: string;
}

const API_BASE = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) || '';

const COLORS = ['#0070f3', '#7c3aed', '#00c853', '#ff9500', '#ff3b30', '#e91e9e', '#00bcd4'];

function formatTokens(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return `${n}`;
}

export const TokenTrendModal: React.FC<TokenTrendModalProps> = ({ open, onClose, modelKey }) => {
  const [data, setData] = useState<TokenDay[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string>('all');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setSelectedModel(modelKey || 'all');
    fetch(`${API_BASE}/api/token-log?range=week`)
      .then(r => r.json())
      .then(res => setData(res.days || []))
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, [open, modelKey]);

  const allModels = Array.from(
    new Set(data.flatMap(d => Object.keys(d.models || {})))
  );

  const chartData = data.map(d => {
    const row: Record<string, any> = { date: d.date.slice(5) };
    if (selectedModel === 'all') {
      for (const m of allModels) {
        row[m] = d.models?.[m]?.tokens || 0;
      }
      row.total = d.total || 0;
    } else {
      row[selectedModel] = d.models?.[selectedModel]?.tokens || 0;
    }
    return row;
  });

  const weekTotal = data.reduce((s, d) => s + (d.total || 0), 0);
  const dailyAvg = data.length > 0 ? Math.round(weekTotal / data.length) : 0;
  const peak = Math.max(...data.map(d => d.total || 0), 0);

  const modelsToChart = selectedModel === 'all' ? allModels : [selectedModel];

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={680}
      centered
      title={null}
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
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BarChartOutlined style={{ fontSize: 20, color: '#0070f3' }} />
            <Title level={4} style={{ margin: 0, fontSize: 18, color: '#e4e4ec' }}>
              本周 Token 用量
            </Title>
          </div>
          <Select
            value={selectedModel}
            onChange={setSelectedModel}
            style={{ width: 180 }}
            options={[
              { value: 'all', label: '全部模型' },
              ...allModels.map(m => ({ value: m, label: m.split('/').pop() || m })),
            ]}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 }}>
          {[
            { label: '本周总量', value: formatTokens(weekTotal), icon: <FireOutlined />, color: '#0070f3' },
            { label: '日均消耗', value: formatTokens(dailyAvg), icon: <CalendarOutlined />, color: '#7c3aed' },
            { label: '峰值', value: formatTokens(peak), icon: <BarChartOutlined />, color: '#ff9500' },
          ].map((stat, i) => (
            <div
              key={i}
              style={{
                background: 'rgba(22,22,35,0.6)', borderRadius: 12, padding: '14px 16px',
                border: '1px solid rgba(255,255,255,0.06)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <span style={{ color: stat.color }}>{stat.icon}</span>
                <Text style={{ color: '#8b8ba3', fontSize: 12 }}>{stat.label}</Text>
              </div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#e4e4ec' }}>{stat.value}</div>
            </div>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
        ) : chartData.length > 0 ? (
          <div style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  {modelsToChart.map((m, i) => (
                    <linearGradient key={m} id={`grad-${i}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={COLORS[i % COLORS.length]} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={COLORS[i % COLORS.length]} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="date" stroke="#5b5b73" fontSize={12} />
                <YAxis stroke="#5b5b73" fontSize={12} tickFormatter={formatTokens} />
                <Tooltip
                  contentStyle={{
                    background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 10, fontSize: 12,
                  }}
                  formatter={(value: number) => [formatTokens(value), '']}
                  labelStyle={{ color: '#8b8ba3' }}
                />
                {modelsToChart.length > 1 && <Legend />}
                {modelsToChart.map((m, i) => (
                  <Area
                    key={m}
                    type="monotone"
                    dataKey={m}
                    name={m.split('/').pop() || m}
                    stroke={COLORS[i % COLORS.length]}
                    fill={`url(#grad-${i})`}
                    strokeWidth={2}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: 40, color: '#5b5b73' }}>
            暂无 Token 用量数据
          </div>
        )}
      </div>
    </Modal>
  );
};
