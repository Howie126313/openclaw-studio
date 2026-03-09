import React, { Suspense, lazy, useState, useEffect } from 'react';
import { Layout, Menu, Typography, Button, Dropdown } from 'antd';
import {
  DashboardOutlined,
  MonitorOutlined,
  RobotOutlined,
  CloudServerOutlined,
  ClockCircleOutlined,
  DatabaseOutlined,
  AppstoreOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  RocketOutlined,
  MedicineBoxOutlined,
  BarChartOutlined,
  KeyOutlined,
  SearchOutlined,
  ApartmentOutlined,
  FileTextOutlined,
  CodeOutlined,
  ProjectOutlined,
  QuestionCircleOutlined,
  SettingOutlined,
  SunOutlined,
  MoonOutlined,
  LaptopOutlined,
  GlobalOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { InstallGuard } from '../components/InstallGuard';
import { useTheme } from '../theme/ThemeProvider';
import type { ThemeMode } from '../theme/ThemeProvider';
import { UpdateIndicator } from '../components/UpdateIndicator';

const { Sider, Content, Header } = Layout;
const { Text } = Typography;

const menuKeys: { key: string; icon: React.ReactNode }[] = [
  { key: '/', icon: <DashboardOutlined /> },
  { key: '/monitor', icon: <MonitorOutlined /> },
  { key: '/agents', icon: <RobotOutlined /> },
  { key: '/agent-graph', icon: <ApartmentOutlined /> },
  { key: '/models', icon: <CloudServerOutlined /> },
  { key: '/cron', icon: <ClockCircleOutlined /> },
  { key: '/memory', icon: <DatabaseOutlined /> },
  { key: '/skills', icon: <AppstoreOutlined /> },
  { key: '/subagents', icon: <RocketOutlined /> },
  { key: '/docs', icon: <FileTextOutlined /> },
  { key: '/terminal', icon: <CodeOutlined /> },
  { key: '/kanban', icon: <ProjectOutlined /> },
  { key: '/usage', icon: <BarChartOutlined /> },
  { key: '/keys', icon: <KeyOutlined /> },
  { key: '/permissions', icon: <SafetyCertificateOutlined /> },
  { key: '/diagnostics', icon: <MedicineBoxOutlined /> },
  { key: '/settings', icon: <SettingOutlined /> },
];

const menuKeyToLabelKey: Record<string, string> = {
  '/': 'menu.dashboard',
  '/monitor': 'menu.monitor',
  '/agents': 'menu.agents',
  '/agent-graph': 'menu.agentGraph',
  '/models': 'menu.models',
  '/cron': 'menu.cron',
  '/memory': 'menu.memory',
  '/skills': 'menu.skills',
  '/subagents': 'menu.subagents',
  '/docs': 'menu.docs',
  '/terminal': 'menu.terminal',
  '/kanban': 'menu.kanban',
  '/usage': 'menu.usage',
  '/keys': 'menu.keys',
  '/permissions': 'menu.permissions',
  '/diagnostics': 'menu.diagnostics',
  '/settings': 'menu.settings',
};

const CommandPalette = lazy(() => import('../components/CommandPalette').then((module) => ({ default: module.CommandPalette })));
const Guidebook = lazy(() => import('../components/Guidebook').then((module) => ({ default: module.Guidebook })));
const dragRegionStyle = { WebkitAppRegion: 'drag' } as React.CSSProperties & { WebkitAppRegion: string };

export const MainLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [guidebookOpen, setGuidebookOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { mode, resolved, setMode } = useTheme();
  const { t, i18n } = useTranslation();

  const isDark = resolved === 'dark';

  const menuItems = menuKeys.map(m => ({
    ...m,
    label: t(menuKeyToLabelKey[m.key] || 'menu.dashboard'),
  }));

  const pageTitle = t(menuKeyToLabelKey[location.pathname] || 'menu.dashboard');

  const langMenuItems = [
    { key: 'zh-CN', label: '简体中文' },
    { key: 'zh-TW', label: '繁體中文' },
    { key: 'en', label: 'English' },
  ];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCmdkOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const themeIcon = mode === 'dark' ? <MoonOutlined /> : mode === 'light' ? <SunOutlined /> : <LaptopOutlined />;

  const themeMenuItems = [
    { key: 'light' as ThemeMode, icon: <SunOutlined />, label: t('common.theme.light') },
    { key: 'dark' as ThemeMode, icon: <MoonOutlined />, label: t('common.theme.dark') },
    { key: 'system' as ThemeMode, icon: <LaptopOutlined />, label: t('common.theme.system') },
  ];

  return (
    <InstallGuard>
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        trigger={null}
        width={240}
        collapsedWidth={72}
        style={{
          background: isDark ? 'rgba(14, 14, 24, 0.9)' : 'rgba(255, 255, 255, 0.85)',
          backdropFilter: 'blur(var(--blur))',
          WebkitBackdropFilter: 'blur(var(--blur))',
          borderRight: `1px solid ${isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}`,
          position: 'fixed',
          height: '100vh',
          left: 0,
          top: 0,
          zIndex: 100,
          display: 'flex',
          flexDirection: 'column' as const,
        }}
      >
        <div
          style={{
            padding: collapsed ? '32px 12px 20px' : '32px 24px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            borderBottom: `1px solid ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'}`,
            justifyContent: collapsed ? 'center' : 'flex-start',
            ...dragRegionStyle,
          }}
        >
          <img src="/favicon-32x32.png" alt="OpenClaw Studio" style={{ width: 28, height: 28, borderRadius: 6 }} />
          {!collapsed && (
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
                OpenClaw Studio
              </div>
              <UpdateIndicator />
            </div>
          )}
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <Menu
            theme={isDark ? 'dark' : 'light'}
            mode="inline"
            selectedKeys={[location.pathname]}
            items={menuItems}
            onClick={({ key }) => navigate(key)}
            style={{
              background: 'transparent',
              borderRight: 'none',
              padding: '12px 8px',
              flex: 1,
              overflowY: 'auto',
              overflowX: 'hidden',
            }}
          />
        </div>

        <div
          style={{
            padding: '16px',
            borderTop: `1px solid ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'}`,
            textAlign: 'center',
            cursor: 'pointer',
            flexShrink: 0,
          }}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? (
            <MenuUnfoldOutlined style={{ color: 'var(--text-secondary)', fontSize: 16 }} />
          ) : (
            <MenuFoldOutlined style={{ color: 'var(--text-secondary)', fontSize: 16 }} />
          )}
        </div>
      </Sider>

      <Layout style={{ marginLeft: collapsed ? 72 : 240, transition: 'margin-left 0.2s ease' }}>
        <Header
          style={{
            background: isDark ? 'rgba(14, 14, 24, 0.7)' : 'rgba(255, 255, 255, 0.7)',
            backdropFilter: 'blur(var(--blur))',
            WebkitBackdropFilter: 'blur(var(--blur))',
            borderBottom: `1px solid ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)'}`,
            padding: '0 36px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            zIndex: 90,
            height: 60,
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: 600, letterSpacing: '-0.01em', color: 'var(--text-primary)' }}>
            {pageTitle}
          </Text>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Button
              type="text"
              icon={<SearchOutlined />}
              onClick={() => setCmdkOpen(true)}
              style={{
                color: 'var(--text-secondary)',
                background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)',
                borderRadius: 8,
                padding: '4px 12px',
                height: 32,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <span>{t('common.search')}</span>
              <kbd
                style={{
                  fontSize: 11,
                  padding: '2px 6px',
                  background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                  border: `1px solid ${isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'}`,
                  borderRadius: 4,
                  color: 'var(--text-secondary)',
                }}
              >
                ⌘K
              </kbd>
            </Button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: '#00c853',
                  boxShadow: '0 0 8px #00c85360',
                }}
              />
              <Text style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{t('common.gatewayOnline')}</Text>
            </div>

            <Dropdown
              menu={{
                items: langMenuItems,
                selectedKeys: [i18n.language],
                onClick: ({ key }) => i18n.changeLanguage(key as string),
              }}
              trigger={['click']}
              placement="bottomRight"
            >
              <Button
                type="text"
                icon={<GlobalOutlined />}
                title={i18n.language === 'zh-CN' ? '简体中文' : i18n.language === 'zh-TW' ? '繁體中文' : 'English'}
                style={{
                  color: 'var(--text-secondary)',
                  background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)',
                  borderRadius: 8,
                  width: 32,
                  height: 32,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              />
            </Dropdown>

            <Dropdown
              menu={{
                items: themeMenuItems,
                selectedKeys: [mode],
                onClick: ({ key }) => setMode(key as ThemeMode),
              }}
              trigger={['click']}
              placement="bottomRight"
            >
              <Button
                type="text"
                icon={themeIcon}
                style={{
                  color: 'var(--text-secondary)',
                  background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)',
                  borderRadius: 8,
                  width: 32,
                  height: 32,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              />
            </Dropdown>

            <Button
              type="text"
              icon={<QuestionCircleOutlined />}
              onClick={() => setGuidebookOpen(true)}
              style={{
                color: 'var(--text-secondary)',
                background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)',
                borderRadius: 8,
                width: 32,
                height: 32,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            />
          </div>
        </Header>

        <Content
          style={{
            padding: '28px 36px',
            minHeight: 'calc(100vh - 60px)',
            background: 'transparent',
          }}
        >
          <Outlet />
        </Content>
      </Layout>

      <Suspense fallback={null}>
        {cmdkOpen ? <CommandPalette open={cmdkOpen} onClose={() => setCmdkOpen(false)} /> : null}
        {guidebookOpen ? <Guidebook open={guidebookOpen} onClose={() => setGuidebookOpen(false)} /> : null}
      </Suspense>
    </Layout>
    </InstallGuard>
  );
};
