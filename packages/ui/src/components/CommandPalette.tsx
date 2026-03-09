import React, { useState, useEffect, useMemo } from 'react';
import { Command } from 'cmdk';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  SearchOutlined, ClockCircleOutlined, RobotOutlined,
  AppstoreOutlined, DatabaseOutlined, FileTextOutlined,
  DashboardOutlined, MonitorOutlined, MessageOutlined,
  CloudServerOutlined, ThunderboltOutlined, MedicineBoxOutlined,
  BarChartOutlined, KeyOutlined,
  ApartmentOutlined, CodeOutlined
} from '@ant-design/icons';
import { usePolling } from '../hooks/usePolling';
import { getSearchItems, type SearchItem } from '@openclaw-dash/api-client';
import './CommandPalette.css';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

// Icon mapping for pages
const getPageIcon = (path: string) => {
  switch (path) {
    case '/': return <DashboardOutlined />;
    case '/monitor': return <MonitorOutlined />;
    case '/chat': return <MessageOutlined />;
    case '/agents': return <RobotOutlined />;
    case '/agent-graph': return <ApartmentOutlined />;
    case '/models': return <CloudServerOutlined />;
    case '/cron': return <ClockCircleOutlined />;
    case '/memory': return <DatabaseOutlined />;
    case '/skills': return <AppstoreOutlined />;
    case '/subagents': return <ThunderboltOutlined />;
    case '/docs': return <FileTextOutlined />;
    case '/terminal': return <CodeOutlined />;
    case '/diagnostics': return <MedicineBoxOutlined />;
    case '/usage': return <BarChartOutlined />;
    case '/keys': return <KeyOutlined />;
    default: return <SearchOutlined />;
  }
};

// Type icon mapping
const getTypeIcon = (type: string, item: SearchItem) => {
  switch (type) {
    case 'page':
      return item.icon ? <span>{item.icon}</span> : getPageIcon(item.id);
    case 'cron':
      return <ClockCircleOutlined style={{ color: '#ff9500' }} />;
    case 'agent':
      return item.icon ? <span>{item.icon}</span> : <RobotOutlined style={{ color: '#0070f3' }} />;
    case 'skill':
      return item.icon ? <span>{item.icon}</span> : <AppstoreOutlined style={{ color: '#00c853' }} />;
    case 'memory':
      return item.icon ? <span>{item.icon}</span> : <FileTextOutlined style={{ color: '#7c3aed' }} />;
    case 'doc':
      return item.icon ? <span>{item.icon}</span> : <FileTextOutlined style={{ color: '#06b6d4' }} />;
    default:
      return <SearchOutlined />;
  }
};

const getTypeLabelKey = (type: string): string => {
  switch (type) {
    case 'page': return 'cmd.page';
    case 'cron': return 'cmd.cron';
    case 'agent': return 'cmd.agent';
    case 'skill': return 'cmd.skill';
    case 'memory': return 'cmd.memoryType';
    case 'doc': return 'cmd.doc';
    default: return type;
  }
};

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { data } = usePolling(getSearchItems, 60000, [], { enabled: open });
  const [search, setSearch] = useState('');

  const items = data?.items || [];

  // Filter items based on search
  const filteredItems = useMemo(() => {
    if (!search.trim()) return items;
    const lower = search.toLowerCase();
    return items.filter(item =>
      item.title.toLowerCase().includes(lower) ||
      item.subtitle?.toLowerCase().includes(lower)
    );
  }, [items, search]);

  // Group by type
  const groupedItems = useMemo(() => {
    const groups: Record<string, SearchItem[]> = {};
    for (const item of filteredItems) {
      if (!groups[item.type]) groups[item.type] = [];
      groups[item.type].push(item);
    }
    return groups;
  }, [filteredItems]);

  // Handle keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd+K or Ctrl+K
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (!open) {
          // This should be handled by parent
        }
      }
      // Escape to close
      if (e.key === 'Escape' && open) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const handleSelect = (item: SearchItem) => {
    if (item.url) {
      navigate(item.url);
    } else if (item.type === 'page') {
      navigate(item.id);
    }
    onClose();
    setSearch('');
  };

  if (!open) return null;

  return (
    <div className="cmdk-overlay" onClick={onClose}>
      <div className="cmdk-modal" onClick={e => e.stopPropagation()}>
        <Command className="cmdk-root" label={t('cmd.label')} loop>
          <div className="cmdk-input-wrapper">
            <SearchOutlined className="cmdk-search-icon" />
            <Command.Input
              className="cmdk-input"
              placeholder={t('cmd.placeholder')}
              value={search}
              onValueChange={setSearch}
              autoFocus
            />
            <kbd className="cmdk-kbd">ESC</kbd>
          </div>

          <Command.List className="cmdk-list">
            <Command.Empty className="cmdk-empty">
              {t('cmd.noResults')}
            </Command.Empty>

            {/* Pages */}
            {groupedItems.page && groupedItems.page.length > 0 && (
              <Command.Group heading={t('cmd.pageNav')} className="cmdk-group">
                {groupedItems.page.map(item => (
                  <Command.Item
                    key={item.id}
                    className="cmdk-item"
                    onSelect={() => handleSelect(item)}
                    value={`page-${item.id}-${item.title}`}
                  >
                    <div className="cmdk-item-icon">{getTypeIcon('page', item)}</div>
                    <div className="cmdk-item-content">
                      <div className="cmdk-item-title">{item.title}</div>
                    </div>
                    <span className="cmdk-item-badge">{t(getTypeLabelKey('page'))}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {/* Agents */}
            {groupedItems.agent && groupedItems.agent.length > 0 && (
              <Command.Group heading={t('cmd.agents')} className="cmdk-group">
                {groupedItems.agent.map(item => (
                  <Command.Item
                    key={item.id}
                    className="cmdk-item"
                    onSelect={() => handleSelect(item)}
                    value={`agent-${item.id}-${item.title}`}
                  >
                    <div className="cmdk-item-icon">{getTypeIcon('agent', item)}</div>
                    <div className="cmdk-item-content">
                      <div className="cmdk-item-title">{item.title}</div>
                      <div className="cmdk-item-subtitle">{item.subtitle}</div>
                    </div>
                    <span className="cmdk-item-badge">{t(getTypeLabelKey('agent'))}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {/* Cron Jobs */}
            {groupedItems.cron && groupedItems.cron.length > 0 && (
              <Command.Group heading={t('cmd.cronJobs')} className="cmdk-group">
                {groupedItems.cron.map(item => (
                  <Command.Item
                    key={item.id}
                    className="cmdk-item"
                    onSelect={() => handleSelect(item)}
                    value={`cron-${item.id}-${item.title}`}
                  >
                    <div className="cmdk-item-icon">{getTypeIcon('cron', item)}</div>
                    <div className="cmdk-item-content">
                      <div className="cmdk-item-title">{item.title}</div>
                      <div className="cmdk-item-subtitle">{item.subtitle}</div>
                    </div>
                    <span className="cmdk-item-badge">{t(getTypeLabelKey('cron'))}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {/* Skills */}
            {groupedItems.skill && groupedItems.skill.length > 0 && (
              <Command.Group heading={t('cmd.skills')} className="cmdk-group">
                {groupedItems.skill.map(item => (
                  <Command.Item
                    key={item.id}
                    className="cmdk-item"
                    onSelect={() => handleSelect(item)}
                    value={`skill-${item.id}-${item.title}`}
                  >
                    <div className="cmdk-item-icon">{getTypeIcon('skill', item)}</div>
                    <div className="cmdk-item-content">
                      <div className="cmdk-item-title">{item.title}</div>
                      <div className="cmdk-item-subtitle">{item.subtitle}</div>
                    </div>
                    <span className="cmdk-item-badge">{t(getTypeLabelKey('skill'))}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {/* Memory */}
            {groupedItems.memory && groupedItems.memory.length > 0 && (
              <Command.Group heading={t('cmd.memory')} className="cmdk-group">
                {groupedItems.memory.map(item => (
                  <Command.Item
                    key={item.id}
                    className="cmdk-item"
                    onSelect={() => handleSelect(item)}
                    value={`memory-${item.id}-${item.title}`}
                  >
                    <div className="cmdk-item-icon">{getTypeIcon('memory', item)}</div>
                    <div className="cmdk-item-content">
                      <div className="cmdk-item-title">{item.title}</div>
                      <div className="cmdk-item-subtitle">{item.subtitle}</div>
                    </div>
                    <span className="cmdk-item-badge">{t(getTypeLabelKey('memory'))}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {/* Docs */}
            {groupedItems.doc && groupedItems.doc.length > 0 && (
              <Command.Group heading={t('cmd.docs')} className="cmdk-group">
                {groupedItems.doc.map(item => (
                  <Command.Item
                    key={item.id}
                    className="cmdk-item"
                    onSelect={() => handleSelect(item)}
                    value={`doc-${item.id}-${item.title}`}
                  >
                    <div className="cmdk-item-icon">{getTypeIcon('doc', item)}</div>
                    <div className="cmdk-item-content">
                      <div className="cmdk-item-title">{item.title}</div>
                      <div className="cmdk-item-subtitle">{item.subtitle}</div>
                    </div>
                    <span className="cmdk-item-badge">{t(getTypeLabelKey('doc'))}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>

          <div className="cmdk-footer">
            <div className="cmdk-footer-item">
              <kbd>↑</kbd>
              <kbd>↓</kbd>
              <span>{t('cmd.navigate')}</span>
            </div>
            <div className="cmdk-footer-item">
              <kbd>↵</kbd>
              <span>{t('cmd.select')}</span>
            </div>
            <div className="cmdk-footer-item">
              <kbd>ESC</kbd>
              <span>{t('cmd.close')}</span>
            </div>
          </div>
        </Command>
      </div>
    </div>
  );
};
