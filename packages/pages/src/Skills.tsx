import React, { useState } from 'react';
import { Typography, Row, Col, Tag, Input } from 'antd';
import {
  AppstoreOutlined, CheckCircleOutlined, CloseCircleOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { GlassCard } from '@openclaw-dash/ui/components/GlassCard';

const { Title, Text } = Typography;
const { Search } = Input;

interface Skill {
  name: string;
  emoji: string;
  description: string;
  source: string;
  status: 'ready' | 'missing';
}

const skills: Skill[] = [
  { name: '1password', emoji: '🔐', description: '设置和使用 1Password CLI (op)', source: 'openclaw-bundled', status: 'ready' },
  { name: 'apple-notes', emoji: '📝', description: '通过 memo CLI 管理 Apple Notes', source: 'openclaw-bundled', status: 'ready' },
  { name: 'apple-reminders', emoji: '⏰', description: '通过 remindctl CLI 管理 Apple Reminders', source: 'openclaw-bundled', status: 'ready' },
  { name: 'bear-notes', emoji: '🐻', description: '通过 grizzly CLI 创建、搜索 Bear 笔记', source: 'openclaw-bundled', status: 'ready' },
  { name: 'blogwatcher', emoji: '📰', description: '监控博客和 RSS/Atom feeds', source: 'openclaw-bundled', status: 'ready' },
  { name: 'blucli', emoji: '🫐', description: 'BluOS CLI 控制播放器', source: 'openclaw-bundled', status: 'ready' },
  { name: 'camsnap', emoji: '📷', description: '从 RTSP/ONVIF 摄像头截取画面', source: 'openclaw-bundled', status: 'ready' },
  { name: 'clawhub', emoji: '🦞', description: 'ClawHub CLI 搜索、安装、发布技能', source: 'openclaw-bundled', status: 'ready' },
  { name: 'gemini', emoji: '♊', description: 'Gemini CLI 一次性问答和生成', source: 'openclaw-bundled', status: 'ready' },
  { name: 'gh-issues', emoji: '🐛', description: 'GitHub Issues 自动处理和 PR', source: 'openclaw-bundled', status: 'ready' },
  { name: 'gifgrep', emoji: '🎞️', description: 'GIF 搜索、下载和提取', source: 'openclaw-bundled', status: 'ready' },
  { name: 'github', emoji: '🐙', description: '通过 gh CLI 操作 GitHub', source: 'openclaw-bundled', status: 'ready' },
  { name: 'gog', emoji: '📧', description: 'Google Workspace CLI', source: 'openclaw-bundled', status: 'ready' },
  { name: 'healthcheck', emoji: '🛡️', description: '主机安全加固和风险配置', source: 'openclaw-bundled', status: 'ready' },
  { name: 'himalaya', emoji: '📬', description: '通过 IMAP/SMTP 管理邮件', source: 'openclaw-bundled', status: 'ready' },
  { name: 'imsg', emoji: '💬', description: 'iMessage/SMS CLI', source: 'openclaw-bundled', status: 'ready' },
  { name: 'mcporter', emoji: '🔌', description: 'MCP 服务器管理和调用', source: 'openclaw-bundled', status: 'ready' },
  { name: 'nano-banana-pro', emoji: '🍌', description: 'Gemini 3 Pro 图像生成/编辑', source: 'openclaw-bundled', status: 'ready' },
  { name: 'nano-pdf', emoji: '📄', description: '自然语言编辑 PDF', source: 'openclaw-bundled', status: 'ready' },
  { name: 'obsidian', emoji: '💎', description: 'Obsidian vault 管理', source: 'openclaw-bundled', status: 'ready' },
  { name: 'openai-whisper', emoji: '🎙️', description: '本地语音转文字', source: 'openclaw-bundled', status: 'ready' },
  { name: 'openhue', emoji: '💡', description: '控制 Philips Hue 灯光', source: 'openclaw-bundled', status: 'ready' },
  { name: 'oracle', emoji: '🔮', description: 'Oracle CLI 提示词和文件打包', source: 'openclaw-bundled', status: 'ready' },
  { name: 'ordercli', emoji: '🍕', description: 'Foodora 订单查询', source: 'openclaw-bundled', status: 'ready' },
  { name: 'peekaboo', emoji: '👀', description: 'macOS UI 截图和自动化', source: 'openclaw-bundled', status: 'ready' },
  { name: 'skill-creator', emoji: '🛠️', description: '创建或更新 AgentSkills', source: 'openclaw-bundled', status: 'ready' },
  { name: 'songsee', emoji: '🎵', description: '音频频谱图和可视化', source: 'openclaw-bundled', status: 'ready' },
  { name: 'sonoscli', emoji: '🔊', description: '控制 Sonos 音箱', source: 'openclaw-bundled', status: 'ready' },
  { name: 'summarize', emoji: '📋', description: '总结/提取 URL 和本地文件内容', source: 'openclaw-bundled', status: 'ready' },
  { name: 'things-mac', emoji: '✅', description: '管理 Things 3 任务', source: 'openclaw-bundled', status: 'ready' },
  { name: 'video-frames', emoji: '🎬', description: '从视频提取帧或片段', source: 'openclaw-bundled', status: 'ready' },
  { name: 'wacli', emoji: '📲', description: 'WhatsApp 消息发送和历史搜索', source: 'openclaw-bundled', status: 'ready' },
  { name: 'weather', emoji: '🌤️', description: '天气查询和预报', source: 'openclaw-bundled', status: 'ready' },
  { name: 'bluebubbles', emoji: '🫧', description: '通过 BlueBubbles 管理 iMessage', source: 'openclaw-bundled', status: 'missing' },
];

export const Skills: React.FC = () => {
  const [search, setSearch] = useState('');

  const filtered = skills.filter(
    s => s.name.includes(search.toLowerCase()) || s.description.includes(search)
  );

  const readyCount = skills.filter(s => s.status === 'ready').length;

  return (
    <div style={{ padding: '0 4px' }}>
      {/* Header */}
      <GlassCard style={{ padding: 24, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Title level={5} style={{ color: '#e4e4ec', margin: 0 }}>
            <AppstoreOutlined style={{ marginRight: 8, color: '#0070f3' }} />
            技能管理
          </Title>
          <div style={{ display: 'flex', gap: 16 }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 20, fontWeight: 700, color: '#00c853' }}>{readyCount}</div>
              <Text style={{ color: '#8b8ba3', fontSize: 12 }}>就绪</Text>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 20, fontWeight: 700, color: '#ff3b30' }}>{skills.length - readyCount}</div>
              <Text style={{ color: '#8b8ba3', fontSize: 12 }}>缺失</Text>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{skills.length}</div>
              <Text style={{ color: '#8b8ba3', fontSize: 12 }}>总计</Text>
            </div>
          </div>
        </div>
        <Search
          placeholder="搜索技能..."
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: 400 }}
          prefix={<SearchOutlined style={{ color: '#8b8ba3' }} />}
        />
      </GlassCard>

      {/* Skill Grid */}
      <Row gutter={[12, 12]}>
        {filtered.map((skill) => (
          <Col xs={24} sm={12} lg={8} xl={6} key={skill.name}>
            <div
              className="glass-card"
              style={{
                padding: 16,
                borderRadius: 16,
                cursor: 'pointer',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                opacity: skill.status === 'missing' ? 0.5 : 1,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                <span style={{ fontSize: 28 }}>{skill.emoji}</span>
                {skill.status === 'ready' ? (
                  <CheckCircleOutlined style={{ color: '#00c853', fontSize: 16 }} />
                ) : (
                  <CloseCircleOutlined style={{ color: '#ff3b30', fontSize: 16 }} />
                )}
              </div>
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>{skill.name}</div>
              <div style={{ fontSize: 12, color: '#8b8ba3', flex: 1 }}>{skill.description}</div>
              <Tag
                style={{
                  marginTop: 8,
                  borderRadius: 6,
                  border: 'none',
                  background: 'rgba(255,255,255,0.04)',
                  color: '#8b8ba3',
                  fontSize: 11,
                  alignSelf: 'flex-start',
                }}
              >
                {skill.source}
              </Tag>
            </div>
          </Col>
        ))}
      </Row>
    </div>
  );
};
