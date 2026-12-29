import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App render crash:', error, info.componentStack);
  }

  private handleResetCacheAndReload = () => {
    try {
      Object.keys(window.localStorage)
        .filter((k) => k.startsWith('watsons_sim_attempts_'))
        .forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-100 text-slate-900">
          <div className="max-w-lg w-full rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-3">
            <h1 className="text-lg font-bold text-rose-700">
              Something crashed while rendering
            </h1>
            <pre className="text-xs bg-slate-900 text-rose-200 rounded-xl p-3 overflow-x-auto whitespace-pre-wrap">
              {this.state.error.message}
            </pre>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-xl bg-[#7e4cf6] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={this.handleResetCacheAndReload}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Clear Watsons Cache &amp; Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}