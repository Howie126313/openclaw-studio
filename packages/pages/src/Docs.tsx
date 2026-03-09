import React, { useEffect, useState, useCallback } from 'react';
import { Typography, Tree, Spin, Empty, Button, Input, Breadcrumb, Tag, Row, Col } from 'antd';
import {
  FileTextOutlined,
  FolderOutlined,
  FolderOpenOutlined,
  ReloadOutlined,
  SearchOutlined,
  BookOutlined,
} from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';

const { Title, Text } = Typography;
const { DirectoryTree } = Tree;

interface DocFile {
  key: string;
  title: string;
  path: string;
  isLeaf: boolean;
  children?: DocFile[];
  size?: number;
  modified?: number;
}

interface DocTreeData {
  files: DocFile[];
  rootPath: string;
}

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5181';

// Fetch docs tree
const getDocsTree = async (): Promise<DocTreeData> => {
  const res = await fetch(`${API_BASE}/api/docs`);
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
};

// Fetch doc content
const getDocContent = async (path: string): Promise<string> => {
  const res = await fetch(`${API_BASE}/api/docs/content?path=${encodeURIComponent(path)}`);
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  const data = await res.json();
  return data.content;
};

// Custom Markdown components for dark theme
const markdownComponents = {
  code({ node, inline, className, children, ...props }: {
    node?: unknown;
    inline?: boolean;
    className?: string;
    children?: React.ReactNode;
  }) {
    const match = /language-(\w+)/.exec(className || '');
    return !inline && match ? (
      <pre
        style={{
          background: 'rgba(0, 0, 0, 0.3)',
          borderRadius: 8,
          padding: 16,
          overflow: 'auto',
          border: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <code className={className} {...props}>
          {children}
        </code>
      </pre>
    ) : (
      <code
        style={{
          background: 'rgba(255, 255, 255, 0.08)',
          padding: '2px 6px',
          borderRadius: 4,
          fontFamily: 'monospace',
          fontSize: '0.9em',
        }}
        {...props}
      >
        {children}
      </code>
    );
  },
  h1: ({ children }: { children?: React.ReactNode }) => (
    <h1 style={{ color: '#e4e4ec', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 12 }}>
      {children}
    </h1>
  ),
  h2: ({ children }: { children?: React.ReactNode }) => (
    <h2 style={{ color: '#e4e4ec', marginTop: 32, marginBottom: 16 }}>
      {children}
    </h2>
  ),
  h3: ({ children }: { children?: React.ReactNode }) => (
    <h3 style={{ color: '#e4e4ec', marginTop: 24, marginBottom: 12 }}>
      {children}
    </h3>
  ),
  p: ({ children }: { children?: React.ReactNode }) => (
    <p style={{ color: '#b4b4c0', lineHeight: 1.8, marginBottom: 16 }}>
      {children}
    </p>
  ),
  ul: ({ children }: { children?: React.ReactNode }) => (
    <ul style={{ color: '#b4b4c0', paddingLeft: 24, marginBottom: 16 }}>
      {children}
    </ul>
  ),
  ol: ({ children }: { children?: React.ReactNode }) => (
    <ol style={{ color: '#b4b4c0', paddingLeft: 24, marginBottom: 16 }}>
      {children}
    </ol>
  ),
  li: ({ children }: { children?: React.ReactNode }) => (
    <li style={{ marginBottom: 8, lineHeight: 1.6 }}>
      {children}
    </li>
  ),
  a: ({ href, children }: { href?: string; children?: React.ReactNode }) => (
    <a
      href={href}
      style={{ color: '#0070f3', textDecoration: 'none' }}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  ),
  blockquote: ({ children }: { children?: React.ReactNode }) => (
    <blockquote
      style={{
        borderLeft: '3px solid #0070f3',
        margin: '16px 0',
        padding: '8px 16px',
        background: 'rgba(0, 112, 243, 0.08)',
        borderRadius: '0 8px 8px 0',
      }}
    >
      {children}
    </blockquote>
  ),
  table: ({ children }: { children?: React.ReactNode }) => (
    <table
      style={{
        width: '100%',
        borderCollapse: 'collapse',
        marginBottom: 16,
        background: 'rgba(255, 255, 255, 0.02)',
        borderRadius: 8,
        overflow: 'hidden',
      }}
    >
      {children}
    </table>
  ),
  th: ({ children }: { children?: React.ReactNode }) => (
    <th
      style={{
        background: 'rgba(255, 255, 255, 0.05)',
        padding: '12px 16px',
        textAlign: 'left',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        fontWeight: 600,
        color: '#e4e4ec',
      }}
    >
      {children}
    </th>
  ),
  td: ({ children }: { children?: React.ReactNode }) => (
    <td
      style={{
        padding: '10px 16px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
        color: '#b4b4c0',
      }}
    >
      {children}
    </td>
  ),
  hr: () => (
    <hr style={{ border: 'none', borderTop: '1px solid rgba(255, 255, 255, 0.1)', margin: '24px 0' }} />
  ),
};

export const Docs: React.FC = () => {
  const [treeData, setTreeData] = useState<DocFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDoc, setSelectedDoc] = useState<DocFile | null>(null);
  const [content, setContent] = useState<string>('');
  const [contentLoading, setContentLoading] = useState(false);
  const [rootPath, setRootPath] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<React.Key[]>([]);

  // Load docs tree
  const loadDocs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getDocsTree();
      setTreeData(data.files);
      setRootPath(data.rootPath);
      // Expand first level by default
      const firstLevelKeys = data.files.map(f => f.key);
      setExpandedKeys(firstLevelKeys);
    } catch (err) {
      console.error('Failed to load docs:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  // Load content when doc selected
  useEffect(() => {
    if (!selectedDoc || !selectedDoc.isLeaf) {
      setContent('');
      return;
    }

    setContentLoading(true);
    getDocContent(selectedDoc.path)
      .then(setContent)
      .catch(err => {
        console.error('Failed to load doc content:', err);
        setContent('加载文档失败');
      })
      .finally(() => setContentLoading(false));
  }, [selectedDoc]);

  // Handle tree selection
  const onSelect = (_keys: React.Key[], info: { node: DocFile }) => {
    if (info.node.isLeaf) {
      setSelectedDoc(info.node);
    }
  };

  // Filter tree by search
  const filterTree = (nodes: DocFile[], query: string): DocFile[] => {
    if (!query) return nodes;
    
    return nodes.reduce((acc: DocFile[], node) => {
      const matches = node.title.toLowerCase().includes(query.toLowerCase());
      
      if (node.isLeaf) {
        if (matches) acc.push(node);
      } else {
        const filteredChildren = node.children ? filterTree(node.children, query) : [];
        if (matches || filteredChildren.length > 0) {
          acc.push({
            ...node,
            children: filteredChildren,
          });
        }
      }
      return acc;
    }, []);
  };

  const filteredTree = searchQuery ? filterTree(treeData, searchQuery) : treeData;

  // Format file size
  const formatSize = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  };

  return (
    <div style={{ padding: '0 4px', height: 'calc(100vh - 104px)' }}>
      <Row gutter={[16, 16]} style={{ height: '100%' }}>
        {/* Left sidebar - Tree */}
        <Col xs={24} lg={8} xl={6} style={{ height: '100%' }}>
          <GlassCard style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: 0 }}>
            {/* Header */}
            <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <BookOutlined style={{ fontSize: 20, color: '#0070f3' }} />
                <Title level={5} style={{ color: '#e4e4ec', margin: 0 }}>
                  文档目录
                </Title>
                <Button
                  type="text"
                  size="small"
                  icon={<ReloadOutlined />}
                  onClick={loadDocs}
                  style={{ marginLeft: 'auto' }}
                />
              </div>
              <Input
                placeholder="搜索文档..."
                prefix={<SearchOutlined style={{ color: '#8b8ba3' }} />}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 8,
                }}
              />
            </div>

            {/* Tree */}
            <div style={{ flex: 1, overflow: 'auto', padding: '8px 0' }}>
              {loading ? (
                <div style={{ padding: 40, textAlign: 'center' }}>
                  <Spin />
                </div>
              ) : filteredTree.length === 0 ? (
                <Empty style={{ marginTop: 40 }} description="暂无文档" />
              ) : (
                <DirectoryTree
                  treeData={filteredTree}
                  onSelect={onSelect}
                  expandedKeys={expandedKeys}
                  onExpand={setExpandedKeys}
                  icon={({ expanded }: { expanded?: boolean }) =>
                    expanded ? (
                      <FolderOpenOutlined style={{ color: '#0070f3' }} />
                    ) : (
                      <FolderOutlined style={{ color: '#8b8ba3' }} />
                    )
                  }
                  style={{
                    background: 'transparent',
                  }}
                  titleRender={(node: DocFile) => (
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {node.isLeaf && <FileTextOutlined style={{ color: '#00c853', fontSize: 12 }} />}
                      <span>{node.title}</span>
                      {node.size && (
                        <Tag style={{ fontSize: 10, marginLeft: 'auto' }}>
                          {formatSize(node.size)}
                        </Tag>
                      )}
                    </span>
                  )}
                />
              )}
            </div>

            {/* Footer */}
            <div style={{ padding: '10px 20px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              <Text style={{ color: '#5b5b73', fontSize: 11 }}>
                {rootPath || '/opt/homebrew/lib/node_modules/openclaw/docs'}
              </Text>
            </div>
          </GlassCard>
        </Col>

        {/* Right content */}
        <Col xs={24} lg={16} xl={18} style={{ height: '100%' }}>
          <GlassCard style={{ height: '100%', display: 'flex', flexDirection: 'column', padding: 0 }}>
            {!selectedDoc ? (
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#8b8ba3',
                }}
              >
                <FileTextOutlined style={{ fontSize: 64, opacity: 0.3, marginBottom: 24 }} />
                <Text style={{ fontSize: 16 }}>选择左侧文档查看内容</Text>
              </div>
            ) : (
              <>
                {/* Breadcrumb header */}
                <div
                  style={{
                    padding: '16px 24px',
                    borderBottom: '1px solid rgba(255,255,255,0.06)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <FileTextOutlined style={{ color: '#00c853', fontSize: 18 }} />
                  <Breadcrumb
                    items={[
                      { title: 'Docs' },
                      { title: selectedDoc.title },
                    ]}
                  />
                  {selectedDoc.size && (
                    <Tag style={{ marginLeft: 'auto' }}>
                      {formatSize(selectedDoc.size)}
                    </Tag>
                  )}
                </div>

                {/* Markdown content */}
                <div
                  style={{
                    flex: 1,
                    overflow: 'auto',
                    padding: '24px 32px',
                  }}
                >
                  {contentLoading ? (
                    <div style={{ textAlign: 'center', padding: 40 }}>
                      <Spin />
                    </div>
                  ) : (
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={markdownComponents}
                    >
                      {content}
                    </ReactMarkdown>
                  )}
                </div>
              </>
            )}
          </GlassCard>
        </Col>
      </Row>
    </div>
  );
};
