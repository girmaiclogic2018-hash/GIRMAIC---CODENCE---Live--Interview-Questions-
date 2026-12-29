import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred in the studio.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `Database access notice (${parsed.operationType || 'request'}): ${parsed.error}`;
        }
      } catch {
        // plain error message
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF6EE] px-6 py-12">
          <div className="max-w-lg w-full rounded-xl border border-clay/35 bg-[#FFFDF8] p-8 shadow-sm space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-6 w-6 text-clay shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1.5">
                <h1 className="font-display text-xl font-semibold text-ink">
                  Something interrupted this view
                </h1>
                <p className="text-sm text-ink-secondary leading-relaxed break-words">
                  {friendly}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Try again</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-md border border-line-strong bg-[#FAF6EE] px-4 py-2 text-sm font-medium text-ink hover:bg-surface-subtle cursor-pointer"
              >
                Reload app
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
