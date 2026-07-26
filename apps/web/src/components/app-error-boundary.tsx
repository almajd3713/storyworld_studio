import { Component, type ReactNode } from 'react';
import { Button } from './ui/button';

export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    // Project content and stack traces are intentionally not rendered or transmitted.
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="grid min-h-screen place-items-center bg-paper p-6 text-center text-ink">
        <div className="max-w-lg">
          <p className="text-sm text-ink/45">Interface recovery</p>
          <h1 className="mt-3 text-5xl font-semibold tracking-[-0.05em]">
            This view could not be displayed.
          </h1>
          <p className="mt-5 leading-7 text-ink/55">
            Your local project remains owned by the backend. Reload the interface to try again.
          </p>
          <Button className="mt-7" onClick={() => window.location.reload()}>
            Reload interface
          </Button>
        </div>
      </main>
    );
  }
}
