import { Component, type ReactNode } from 'react';

/** If the page breaks, say so and offer a way out instead of leaving a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="page">
        <div className="intro" role="alert">
          <h1>Something broke on this page.</h1>
          <p className="lead">It’s a fault in Sqoant, not in your wallet or browser. Reloading usually fixes it.</p>
          <button type="button" className="button primary" onClick={() => location.reload()}>Reload</button>
        </div>
      </main>
    );
  }
}
