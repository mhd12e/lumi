import { Component, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props { children: ReactNode }
interface State { hasError: boolean; error?: Error }

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-dvh flex items-center justify-center bg-surface-subtle p-4">
        <div className="card-padded max-w-md w-full text-center">
          <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-warning-50 text-warning-600">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-ink-primary">Oops! Something went wrong</h2>
          <p className="mt-2 text-base text-ink-muted">Don't worry, your progress is saved.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn btn-md btn-primary mt-5"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </button>
        </div>
      </div>
    );
  }
}
