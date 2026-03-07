import React from 'react';
import { Skeleton, Row, Col } from 'antd';
import { GlassCard } from './GlassCard';

interface PageSkeletonProps {
  /** Number of top stat cards to show */
  statCards?: number;
  /** Number of content blocks to show */
  blocks?: number;
}

export const PageSkeleton: React.FC<PageSkeletonProps> = ({ statCards = 4, blocks = 2 }) => {
  return (
    <div style={{ padding: '0 4px' }}>
      {/* Top stat cards skeleton */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {Array.from({ length: statCards }).map((_, i) => (
          <Col xs={24} sm={12} lg={24 / statCards} key={i}>
            <GlassCard style={{ minHeight: 110, padding: '20px 24px' }}>
              <Skeleton
                active
                title={{ width: '40%', style: { marginBottom: 8 } }}
                paragraph={{ rows: 2, width: ['60%', '30%'] }}
                style={{ opacity: 0.5 }}
              />
            </GlassCard>
          </Col>
        ))}
      </Row>

      {/* Content blocks skeleton */}
      <div style={{ display: 'grid', gridTemplateColumns: blocks > 1 ? 'repeat(2, 1fr)' : '1fr', gap: 16 }}>
        {Array.from({ length: blocks }).map((_, i) => (
          <GlassCard key={i} style={{ padding: 24, minHeight: 280 }}>
            <Skeleton
              active
              title={{ width: '30%' }}
              paragraph={{ rows: 6, width: ['100%', '90%', '80%', '85%', '70%', '60%'] }}
              style={{ opacity: 0.5 }}
            />
          </GlassCard>
        ))}
      </div>
    </div>
  );
};
