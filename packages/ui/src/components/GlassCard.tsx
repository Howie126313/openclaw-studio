import React from 'react';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
  glow?: 'blue' | 'green' | 'orange' | 'purple' | 'red';
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  style,
  onClick,
  glow,
}) => {
  return (
    <div
      className={`glass-card stat-card ${glow || ''} ${className}`}
      style={style}
      onClick={onClick}
    >
      {children}
    </div>
  );
};
