import React from 'react';
import { Typography, Button } from 'antd';

const { Title, Text } = Typography;

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          background: '#0a0a0f',
          color: '#e4e4ec',
          padding: 40,
        }}>
          <Title level={2} style={{ color: '#ff3b30' }}>⚠️ 页面渲染出错</Title>
          <Text style={{ color: '#8b8ba3', marginBottom: 16, maxWidth: 600, textAlign: 'center' }}>
            {this.state.error?.message}
          </Text>
          <Button type="primary" onClick={() => {
            this.setState({ hasError: false, error: null });
            window.location.href = '/';
          }}>
            返回首页
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
