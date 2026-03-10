import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ConfigProvider, theme, type ConfigProviderProps } from 'antd';
import { useTranslation } from 'react-i18next';
import { ErrorBoundary } from '@openclaw-dash/ui/components/ErrorBoundary';
import { PageSkeleton } from '@openclaw-dash/ui/components/PageSkeleton';
import { MainLayout } from '@openclaw-dash/ui/layouts/MainLayout';
import { ThemeProvider, useTheme } from '@openclaw-dash/ui/theme/ThemeProvider';
import { darkTheme, lightTheme } from '@openclaw-dash/ui/theme';
import '@openclaw-dash/ui/theme/global.css';

type AntdLocale = NonNullable<ConfigProviderProps['locale']>;

const antdLocaleLoaders: Record<string, () => Promise<{ default: AntdLocale }>> = {
  'zh-CN': () => import('antd/locale/zh_CN'),
  'zh-TW': () => import('antd/locale/zh_TW'),
  en: () => import('antd/locale/en_US'),
};

const Dashboard = lazy(() => import('@openclaw-dash/pages/Dashboard').then((module) => ({ default: module.Dashboard })));
const Monitor = lazy(() => import('@openclaw-dash/pages/Monitor').then((module) => ({ default: module.Monitor })));
const Chat = lazy(() => import('@openclaw-dash/pages/Chat').then((module) => ({ default: module.Chat })));
const Agents = lazy(() => import('@openclaw-dash/pages/Agents').then((module) => ({ default: module.Agents })));
const Subagents = lazy(() => import('@openclaw-dash/pages/Subagents').then((module) => ({ default: module.Subagents })));
const Models = lazy(() => import('@openclaw-dash/pages/Models').then((module) => ({ default: module.Models })));
const CronJobs = lazy(() => import('@openclaw-dash/pages/CronJobs').then((module) => ({ default: module.CronJobs })));
const Memory = lazy(() => import('@openclaw-dash/pages/Memory').then((module) => ({ default: module.Memory })));
const Skills = lazy(() => import('@openclaw-dash/pages/Skills').then((module) => ({ default: module.Skills })));
const Diagnostics = lazy(() => import('@openclaw-dash/pages/Diagnostics').then((module) => ({ default: module.Diagnostics })));
const Usage = lazy(() => import('@openclaw-dash/pages/Usage').then((module) => ({ default: module.Usage })));
const Keys = lazy(() => import('@openclaw-dash/pages/Keys').then((module) => ({ default: module.Keys })));
const AgentGraph = lazy(() => import('@openclaw-dash/pages/AgentGraph').then((module) => ({ default: module.AgentGraph })));
const Docs = lazy(() => import('@openclaw-dash/pages/Docs').then((module) => ({ default: module.Docs })));
const Terminal = lazy(() => import('@openclaw-dash/pages/Terminal').then((module) => ({ default: module.Terminal })));
const Kanban = lazy(() => import('@openclaw-dash/pages/Kanban').then((module) => ({ default: module.Kanban })));
const Settings = lazy(() => import('@openclaw-dash/pages/Settings').then((module) => ({ default: module.Settings })));
const Permissions = lazy(() => import('@openclaw-dash/pages/Permissions').then((module) => ({ default: module.Permissions })));

function withPageFallback(element: ReactNode) {
  return <Suspense fallback={<PageSkeleton statCards={3} blocks={2} />}>{element}</Suspense>;
}

function ThemedApp() {
  const { resolved } = useTheme();
  const { i18n } = useTranslation();
  const [antdLocale, setAntdLocale] = useState<AntdLocale>();
  const isDark = resolved === 'dark';

  useEffect(() => {
    let cancelled = false;
    const loadLocale = antdLocaleLoaders[i18n.language] || antdLocaleLoaders['zh-CN'];
    loadLocale().then((module) => {
      if (!cancelled) setAntdLocale(module.default);
    });
    return () => {
      cancelled = true;
    };
  }, [i18n.language]);

  return (
    <ConfigProvider
      theme={{
        ...(isDark ? darkTheme : lightTheme),
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
      }}
      locale={antdLocale}
    >
      <BrowserRouter>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={withPageFallback(<Dashboard />)} />
            <Route path="/monitor" element={withPageFallback(<Monitor />)} />
            <Route path="/agents" element={withPageFallback(<Agents />)} />
            <Route path="/models" element={withPageFallback(<Models />)} />
            <Route path="/cron" element={withPageFallback(<CronJobs />)} />
            <Route path="/memory" element={withPageFallback(<Memory />)} />
            <Route path="/skills" element={withPageFallback(<Skills />)} />
            <Route path="/subagents" element={withPageFallback(<Subagents />)} />
            <Route path="/diagnostics" element={withPageFallback(<Diagnostics />)} />
            <Route path="/usage" element={withPageFallback(<Usage />)} />
            <Route path="/keys" element={withPageFallback(<Keys />)} />
            <Route path="/permissions" element={withPageFallback(<Permissions />)} />
            <Route path="/agent-graph" element={withPageFallback(<AgentGraph />)} />
            <Route path="/docs" element={withPageFallback(<Docs />)} />
            <Route path="/terminal" element={withPageFallback(<Terminal />)} />
            <Route path="/kanban" element={withPageFallback(<Kanban />)} />
            <Route path="/settings" element={withPageFallback(<Settings />)} />
            {/* Keep /chat route for backward compat but not in nav */}
            <Route path="/chat" element={withPageFallback(<Chat />)} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ThemedApp />
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
