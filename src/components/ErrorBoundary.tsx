import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen bg-[#030303] flex items-center justify-center px-6">
          <div className="max-w-lg w-full text-center">
            {/* Red glow */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-[#e62b1e]/10 blur-[200px] rounded-full pointer-events-none" />

            <div className="relative z-10">
              {/* Error icon */}
              <div className="w-20 h-20 mx-auto mb-8 rounded-full bg-ted-red/10 border border-ted-red/20 flex items-center justify-center">
                <svg className="w-10 h-10 text-ted-red" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                </svg>
              </div>

              <h1 className="text-3xl font-black text-white mb-3">
                Something went wrong
              </h1>
              <p className="text-gray-500 text-sm mb-8 leading-relaxed">
                We encountered an unexpected error. Please try refreshing the page.
                If the problem persists, contact us at{' '}
                <a href="mailto:support@TEDxAmman.org" className="text-ted-red hover:underline">
                  support@TEDxAmman.org
                </a>
              </p>

              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={() => window.location.reload()}
                  className="px-6 py-3 bg-ted-red text-white font-bold rounded-lg hover:bg-red-700 transition-colors text-sm"
                >
                  Refresh Page
                </button>
                <a
                  href="/"
                  className="px-6 py-3 bg-white/5 border border-white/10 text-white font-bold rounded-lg hover:bg-white/10 transition-colors text-sm"
                >
                  Go to Homepage
                </a>
              </div>

              {/* Error details (dev only) */}
              {process.env.NODE_ENV === 'development' && this.state.error && (
                <details className="mt-8 text-left bg-zinc-900 border border-zinc-800 rounded-lg p-4">
                  <summary className="text-xs text-gray-500 cursor-pointer font-bold uppercase tracking-wider">
                    Error Details
                  </summary>
                  <pre className="mt-3 text-xs text-red-400 overflow-auto max-h-40 whitespace-pre-wrap">
                    {this.state.error.message}
                    {'\n\n'}
                    {this.state.error.stack}
                  </pre>
                </details>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
