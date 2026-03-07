import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ConfigProvider, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import zhTW from 'antd/locale/zh_TW';
import enUS from 'antd/locale/en_US';
import { useTranslation } from 'react-i18next';
import { darkTheme, lightTheme, MainLayout, ErrorBoundary, ThemeProvider, useTheme } from '@openclaw-dash/ui';
import {
  Dashboard, Monitor, Chat, Agents, Subagents, Models,
  CronJobs, Memory, Skills, Diagnostics, Usage, Keys,
  AgentGraph, Docs, Terminal, Kanban, Settings, Permissions,
} from '@openclaw-dash/pages';
import '@openclaw-dash/ui/theme/global.css';

const antdLocales: Record<string, typeof zhCN> = {
  'zh-CN': zhCN,
  'zh-TW': zhTW,
  en: enUS,
};

function ThemedApp() {
  const { resolved } = useTheme();
  const { i18n } = useTranslation();
  const isDark = resolved === 'dark';
  const antdLocale = antdLocales[i18n.language] || antdLocales['zh-CN'];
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
            <Route path="/" element={<Dashboard />} />
            <Route path="/monitor" element={<Monitor />} />
            <Route path="/agents" element={<Agents />} />
            <Route path="/models" element={<Models />} />
            <Route path="/cron" element={<CronJobs />} />
            <Route path="/memory" element={<Memory />} />
            <Route path="/skills" element={<Skills />} />
            <Route path="/subagents" element={<Subagents />} />
            <Route path="/diagnostics" element={<Diagnostics />} />
            <Route path="/usage" element={<Usage />} />
            <Route path="/keys" element={<Keys />} />
            <Route path="/permissions" element={<Permissions />} />
            <Route path="/agent-graph" element={<AgentGraph />} />
            <Route path="/docs" element={<Docs />} />
            <Route path="/terminal" element={<Terminal />} />
            <Route path="/kanban" element={<Kanban />} />
            <Route path="/settings" element={<Settings />} />
            {/* Keep /chat route for backward compat but not in nav */}
            <Route path="/chat" element={<Chat />} />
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
