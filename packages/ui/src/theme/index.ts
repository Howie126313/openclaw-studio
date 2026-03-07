import type { ThemeConfig } from 'antd';

// Unifi-inspired dark theme with iOS 26 glassmorphism
export const darkTheme: ThemeConfig = {
  token: {
    colorPrimary: '#0070f3',
    colorBgBase: '#0a0a0f',
    colorBgContainer: 'rgba(22, 22, 35, 0.75)',
    colorBgElevated: 'rgba(30, 30, 50, 0.85)',
    colorBgLayout: '#0a0a0f',
    colorText: '#e4e4ec',
    colorTextSecondary: '#8b8ba3',
    colorBorder: 'rgba(255, 255, 255, 0.08)',
    colorBorderSecondary: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 16,
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", sans-serif',
    fontSize: 14,
    controlHeight: 40,
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
  },
  components: {
    Layout: {
      siderBg: 'rgba(14, 14, 24, 0.9)',
      headerBg: 'rgba(14, 14, 24, 0.7)',
      bodyBg: '#0a0a0f',
    },
    Menu: {
      darkItemBg: 'transparent',
      darkItemSelectedBg: 'rgba(0, 112, 243, 0.15)',
      darkItemHoverBg: 'rgba(255, 255, 255, 0.05)',
      darkItemColor: '#8b8ba3',
      darkItemSelectedColor: '#0070f3',
    },
    Card: {
      colorBgContainer: 'rgba(22, 22, 35, 0.6)',
    },
    Table: {
      colorBgContainer: 'rgba(22, 22, 35, 0.4)',
      headerBg: 'rgba(22, 22, 35, 0.6)',
    },
    Input: {
      colorBgContainer: 'rgba(22, 22, 35, 0.5)',
    },
    Button: {
      primaryShadow: '0 4px 14px rgba(0, 112, 243, 0.3)',
    },
  },
};

// Glass card styles
export const glassCard: React.CSSProperties = {
  background: 'rgba(22, 22, 35, 0.6)',
  backdropFilter: 'blur(24px)',
  WebkitBackdropFilter: 'blur(24px)',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: 20,
  boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
};

export const glassCardHover: React.CSSProperties = {
  ...glassCard,
  border: '1px solid rgba(255, 255, 255, 0.12)',
  boxShadow: '0 12px 40px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
};

export const lightTheme: ThemeConfig = {
  token: {
    colorPrimary: '#0070f3',
    colorBgBase: '#f5f5f7',
    colorBgContainer: 'rgba(255, 255, 255, 0.7)',
    colorBgElevated: 'rgba(255, 255, 255, 0.85)',
    colorBgLayout: '#f5f5f7',
    colorText: '#1d1d1f',
    colorTextSecondary: '#6e6e73',
    colorBorder: 'rgba(0, 0, 0, 0.08)',
    colorBorderSecondary: 'rgba(0, 0, 0, 0.04)',
    borderRadius: 16,
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", sans-serif',
    fontSize: 14,
    controlHeight: 40,
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
  },
  components: {
    Layout: {
      siderBg: 'rgba(255, 255, 255, 0.75)',
      headerBg: 'rgba(255, 255, 255, 0.6)',
      bodyBg: '#f5f5f7',
    },
    Menu: {
      itemBg: 'transparent',
      itemSelectedBg: 'rgba(0, 112, 243, 0.1)',
      itemHoverBg: 'rgba(0, 0, 0, 0.04)',
      itemColor: '#6e6e73',
      itemSelectedColor: '#0070f3',
    },
    Card: {
      colorBgContainer: 'rgba(255, 255, 255, 0.65)',
    },
    Table: {
      colorBgContainer: 'rgba(255, 255, 255, 0.5)',
      headerBg: 'rgba(255, 255, 255, 0.65)',
    },
    Input: {
      colorBgContainer: 'rgba(255, 255, 255, 0.6)',
    },
    Button: {
      primaryShadow: '0 4px 14px rgba(0, 112, 243, 0.2)',
    },
  },
};
