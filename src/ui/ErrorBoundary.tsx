import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { LogoMark } from '../layout/Logo';
import { Button } from './Button';

export interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Intentionally silent in production UI; fallback lets the user reload cleanly.
  }

  private handleReload = () => {
    window.location.reload();
  };

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="error-boundary" role="alert">
        <div className="panel error-boundary__panel">
          <div className="empty-state__glyph" aria-hidden="true">
            <LogoMark size={30} />
          </div>
          <h1 className="error-boundary__title">Something went wrong</h1>
          <p className="error-boundary__description">
            Sieve hit an unexpected error while rendering this page. Your saved data in
            this browser was not cleared. Reload to continue.
          </p>
          <Button variant="primary" onClick={this.handleReload}>
            Reload Sieve
          </Button>
        </div>
      </main>
    );
  }
}
