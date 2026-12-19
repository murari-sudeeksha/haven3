import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './ui';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Haven UI ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold">
            Unexpected Error
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold text-ink">
            Something went wrong
          </h1>
          <p className="mt-2 max-w-md text-sm text-ink-muted">{this.state.message}</p>
          <Button
            className="mt-6"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.href = '/';
            }}
          >
            Return Home
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
