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
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#FFFBF5',
            padding: '16px',
            fontFamily: 'Nunito, sans-serif',
          }}
        >
          <div
            className="clay"
            style={{
              padding: '40px',
              maxWidth: '420px',
              textAlign: 'center',
            }}
          >
            <div
              className="clay-sm"
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
                backgroundColor: '#fef3c7',
              }}
            >
              <AlertTriangle size={28} style={{ color: '#d97706' }} />
            </div>

            <h2
              style={{
                fontSize: '22px',
                fontWeight: 800,
                color: '#1f2937',
                marginBottom: '8px',
                margin: '0 0 8px',
              }}
            >
              Oops! Something went wrong
            </h2>

            <p
              style={{
                color: '#6b7280',
                marginBottom: '24px',
                fontSize: '15px',
                lineHeight: 1.5,
                margin: '0 0 24px',
              }}
            >
              Don't worry, your progress is saved.
            </p>

            <button
              onClick={() => window.location.reload()}
              className="clay-btn clay-green"
              style={{
                color: '#fff',
                padding: '12px 28px',
                borderRadius: '14px',
                fontSize: '17px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                fontFamily: 'Nunito, sans-serif',
              }}
            >
              <RefreshCw size={18} />
              Try Again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
