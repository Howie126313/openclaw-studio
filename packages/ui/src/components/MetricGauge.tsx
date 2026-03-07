import React from 'react';

interface MetricGaugeProps {
  label: string;
  value: number; // 0-100
  suffix?: string;
  detail?: string;
  color?: string;
  icon?: React.ReactNode;
}

export const MetricGauge: React.FC<MetricGaugeProps> = ({
  label,
  value,
  suffix = '%',
  detail,
  color = '#0070f3',
  icon,
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {icon && <span style={{ fontSize: 16, color }}>{icon}</span>}
          <span style={{ fontSize: 13, color: '#8b8ba3' }}>{label}</span>
        </div>
        <span style={{ fontSize: 15, fontWeight: 600, color }}>
          {value.toFixed(1)}{suffix}
        </span>
      </div>
      <div
        style={{
          height: 6,
          borderRadius: 3,
          background: 'rgba(255,255,255,0.06)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${Math.min(value, 100)}%`,
            borderRadius: 3,
            background: `linear-gradient(90deg, ${color}, ${color}aa)`,
            boxShadow: `0 0 12px ${color}40`,
            transition: 'width 0.8s ease',
          }}
        />
      </div>
      {detail && (
        <span style={{ fontSize: 12, color: '#8b8ba3' }}>{detail}</span>
      )}
    </div>
  );
};
