import React from 'react';
import { reportCrash } from '../utils/crashReport';

// Root error boundary: catches render crashes anywhere in the app and
// shows a recoverable screen instead of a blank white page. Class
// component on purpose — function components cannot be error boundaries.
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // Log for diagnostics; the user only ever sees the fallback UI.
    // eslint-disable-next-line no-console
    console.error('Penlix crashed:', error, info?.componentStack);
    // Send one sanitised report to the admin feedback list (fire-and-forget).
    reportCrash(error, info);
  }

  // The boundary sits above the Router, so a tripped fallback used to stick
  // until a full reload. Clear it on any route change instead.
  handleNavigation = () => {
    if (this.state.hasError) this.setState({ hasError: false });
  };

  componentDidMount() {
    window.addEventListener('popstate', this.handleNavigation);
    // react-router navigates via pushState/replaceState, which fire no
    // event: patch them once so a route change also clears the boundary.
    if (!window.__penlixHistoryPatched) {
      window.__penlixHistoryPatched = true;
      for (const method of ['pushState', 'replaceState']) {
        const original = window.history[method];
        window.history[method] = function (...args) {
          const result = original.apply(this, args);
          window.dispatchEvent(new Event('penlix:navigate'));
          return result;
        };
      }
    }
    window.addEventListener('penlix:navigate', this.handleNavigation);
  }

  componentWillUnmount() {
    window.removeEventListener('popstate', this.handleNavigation);
    window.removeEventListener('penlix:navigate', this.handleNavigation);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    // Theme-aware fallback: read the current theme instead of hardcoding
    // the dark palette (light-mode users got a dark slab before).
    const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const colors = isDark
      ? { bg: '#020617', card: '#0F172A', border: '#1E293B', text: '#ffffff', muted: '#94A3B8' }
      : { bg: '#F8FAFC', card: '#ffffff', border: '#E2E8F0', text: '#0F172A', muted: '#64748B' };

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
          backgroundColor: colors.bg,
          color: colors.text,
          fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
        }}
      >
        <div
          style={{
            backgroundColor: colors.card,
            border: `1px solid ${colors.border}`,
            borderRadius: 16,
            padding: 40,
            maxWidth: 420,
            width: '100%',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              backgroundColor: '#8B6F47',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 32,
              fontWeight: 800,
              margin: '0 auto 16px',
            }}
          >
            P
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 8px' }}>Something went wrong</h2>
          <p style={{ fontSize: 14, color: colors.muted, margin: '0 0 24px', lineHeight: 1.5 }}>
            Penlix hit an unexpected error. Reloading usually fixes it — anything you already saved is still there.
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            style={{
              backgroundColor: '#8B6F47',
              color: '#fff',
              border: 'none',
              borderRadius: 12,
              padding: '12px 32px',
              fontSize: 15,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Reload Penlix
          </button>
          <div style={{ marginTop: 12 }}>
            <a href="/" style={{ fontSize: 14, color: colors.muted, textDecoration: 'underline' }}>
              Back to home
            </a>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
