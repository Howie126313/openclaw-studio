import React, { useState, useCallback } from 'react';
import { Typography, Input, Button, Row, Col, Tag, Spin, List, message, Tabs } from 'antd';
import {
  SearchOutlined, DatabaseOutlined, FileTextOutlined,
  SaveOutlined, FolderOpenOutlined, EditOutlined,
} from '@ant-design/icons';
import Editor from '@monaco-editor/react';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';
import { usePolling } from '@openclaw-dash/ui/hooks/usePolling';
import { getMemoryFiles, readMemoryFile, writeMemoryFile, searchMemory } from '@openclaw-dash/api-client';
import type { MemoryFile } from '@openclaw-dash/api-client';

const { Title, Text, Paragraph } = Typography;
const { Search } = Input;

interface SearchResult { path: string; line: number; content: string; score: number }

export const Memory: React.FC = () => {
  const { data: filesData, loading: filesLoading } = usePolling(getMemoryFiles, 30000);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [originalContent, setOriginalContent] = useState('');
  const [fileLoading, setFileLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Search state
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const loadFile = useCallback(async (path: string) => {
    setFileLoading(true);
    setSelectedFile(path);
    try {
      const res = await readMemoryFile(path);
      setFileContent(res.content || '');
      setOriginalContent(res.content || '');
    } catch (e) {
      message.error('读取文件失败');
    } finally {
      setFileLoading(false);
    }
  }, []);

  const saveFile = useCallback(async () => {
    if (!selectedFile) return;
    setSaving(true);
    try {
      await writeMemoryFile(selectedFile, fileContent);
      setOriginalContent(fileContent);
      message.success('保存成功');
    } catch (e) {
      message.error('保存失败');
    } finally {
      setSaving(false);
    }
  }, [selectedFile, fileContent]);

  const handleSearch = async (value: string) => {
    if (!value.trim()) return;
    setSearchLoading(true);
    setSearched(true);
    try {
      const data = await searchMemory(value.trim()) as { results?: SearchResult[] };
      setSearchResults(data?.results || []);
    } catch {
      setSearchResults([]);
    } finally {
      setSearchLoading(false);
    }
  };

  const isDirty = fileContent !== originalContent;
  const files = filesData?.files || [];

  const scoreColor = (score: number) => score >= 0.8 ? '#00c853' : score >= 0.6 ? '#ff9500' : '#ff3b30';

  const formatSize = (b: number) => b >= 1024 ? `${(b / 1024).toFixed(1)} KB` : `${b} B`;

  return (
    <div style={{ padding: '0 4px' }}>
      <Tabs
        defaultActiveKey="editor"
        items={[
          {
            key: 'editor',
            label: <span><EditOutlined /> 编辑器</span>,
            children: (
              <Row gutter={16} style={{ height: 'calc(100vh - 180px)' }}>
                {/* File List */}
                <Col xs={24} lg={6}>
                  <GlassCard style={{ padding: 16, height: '100%', overflow: 'auto' }}>
                    <Title level={5} style={{ color: '#e4e4ec', marginBottom: 12, fontSize: 14 }}>
                      <FolderOpenOutlined style={{ marginRight: 8 }} />
                      工作空间文件
                    </Title>
                    {filesLoading ? <Spin /> : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {files.map((f: MemoryFile) => (
                          <div
                            key={f.path}
                            onClick={() => loadFile(f.path)}
                            style={{
                              padding: '8px 12px',
                              borderRadius: 8,
                              cursor: 'pointer',
                              background: selectedFile === f.path ? 'rgba(0,112,243,0.15)' : 'transparent',
                              border: selectedFile === f.path ? '1px solid rgba(0,112,243,0.3)' : '1px solid transparent',
                              transition: 'all 0.15s',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <FileTextOutlined style={{ color: f.path === 'MEMORY.md' ? '#0070f3' : '#8b8ba3', fontSize: 12 }} />
                              <span style={{ fontSize: 13, fontWeight: selectedFile === f.path ? 600 : 400 }}>{f.name}</span>
                            </div>
                            <div style={{ fontSize: 11, color: '#8b8ba3', marginTop: 2, paddingLeft: 18 }}>
                              {formatSize(f.size)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </GlassCard>
                </Col>

                {/* Editor */}
                <Col xs={24} lg={18}>
                  <GlassCard style={{ padding: 0, height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    {/* Editor toolbar */}
                    <div style={{ padding: '10px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Text style={{ fontFamily: 'monospace', fontSize: 13 }}>{selectedFile || '选择文件'}</Text>
                        {isDirty && <Tag color="orange" style={{ borderRadius: 4, border: 'none', fontSize: 11 }}>未保存</Tag>}
                      </div>
                      <Button
                        type="primary"
                        icon={<SaveOutlined />}
                        size="small"
                        disabled={!isDirty || !selectedFile}
                        loading={saving}
                        onClick={saveFile}
                      >
                        保存
                      </Button>
                    </div>
                    {/* Monaco Editor */}
                    <div style={{ flex: 1, minHeight: 0 }}>
                      {fileLoading ? (
                        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}><Spin /></div>
                      ) : selectedFile ? (
                        <Editor
                          height="100%"
                          language="markdown"
                          theme="vs-dark"
                          value={fileContent}
                          onChange={(v) => setFileContent(v || '')}
                          options={{
                            minimap: { enabled: false },
                            fontSize: 14,
                            lineNumbers: 'on',
                            wordWrap: 'on',
                            scrollBeyondLastLine: false,
                            padding: { top: 12 },
                            renderWhitespace: 'none',
                          }}
                        />
                      ) : (
                        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', color: '#8b8ba3' }}>
                          ← 选择一个文件开始编辑
                        </div>
                      )}
                    </div>
                  </GlassCard>
                </Col>
              </Row>
            ),
          },
          {
            key: 'search',
            label: <span><SearchOutlined /> 语义搜索</span>,
            children: (
              <div>
                <GlassCard style={{ padding: 24, marginBottom: 16 }}>
                  <Title level={5} style={{ color: '#e4e4ec', marginBottom: 16 }}>
                    <DatabaseOutlined style={{ marginRight: 8, color: '#7c3aed' }} />
                    向量记忆搜索
                  </Title>
                  <Search
                    placeholder="搜索记忆内容..."
                    allowClear
                    enterButton={<Button type="primary" icon={<SearchOutlined />}>搜索</Button>}
                    size="large"
                    onSearch={handleSearch}
                    loading={searchLoading}
                    style={{ maxWidth: 600 }}
                  />
                  <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <Text style={{ color: '#8b8ba3', fontSize: 13 }}>快捷:</Text>
                    {['AI 日报', '定时任务', 'OpenClaw 配置', '项目决策'].map(tag => (
                      <Tag key={tag} onClick={() => handleSearch(tag)}
                        style={{ cursor: 'pointer', borderRadius: 8, background: 'rgba(0,112,243,0.1)', border: 'none', color: '#0070f3' }}>
                        {tag}
                      </Tag>
                    ))}
                  </div>
                </GlassCard>
                <GlassCard style={{ padding: 24 }}>
                  {searchLoading ? <div style={{ textAlign: 'center', padding: 40 }}><Spin size="large" /></div>
                    : !searched ? <div style={{ textAlign: 'center', padding: 40, color: '#8b8ba3' }}>输入关键词搜索</div>
                    : searchResults.length === 0 ? <div style={{ textAlign: 'center', padding: 40, color: '#8b8ba3' }}>未找到结果</div>
                    : (
                      <List
                        dataSource={searchResults}
                        renderItem={(item) => (
                          <div className="glass-card" style={{ padding: 16, borderRadius: 14, marginBottom: 12 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <FileTextOutlined style={{ color: '#0070f3' }} />
                                <Text
                                  style={{ fontFamily: 'monospace', fontSize: 13, cursor: 'pointer', color: '#0070f3' }}
                                  onClick={() => { loadFile(item.path); }}
                                >
                                  {item.path}#{item.line}
                                </Text>
                              </div>
                              <Tag style={{ borderRadius: 6, border: 'none', background: `${scoreColor(item.score)}20`, color: scoreColor(item.score) }}>
                                {(item.score * 100).toFixed(0)}%
                              </Tag>
                            </div>
                            <Paragraph style={{ color: '#e4e4ec', margin: 0, fontSize: 14, lineHeight: 1.6, padding: '8px 12px', background: 'rgba(0,0,0,0.2)', borderRadius: 8 }}>
                              {item.content}
                            </Paragraph>
                          </div>
                        )}
                      />
                    )}
                </GlassCard>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
};
