import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './ui/button';
import { getHomeHref } from '../utils/appPaths';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export default class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare props: Readonly<ErrorBoundaryProps>;
  declare state: ErrorBoundaryState;
  declare setState: (state: Partial<ErrorBoundaryState>) => void;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'Wystąpił nieoczekiwany błąd aplikacji.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error) {
        message = parsed.error;
      }
    } catch {
      // Not JSON, keep original message
    }
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
          <div className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-slate-200 p-8 text-center space-y-6">
            <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto">
              <AlertCircle className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">Ups! Coś poszło nie tak</h2>
              <p className="text-sm text-slate-600 break-words">{this.state.errorMessage}</p>
            </div>
            <Button
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.href = getHomeHref();
              }}
              className="gap-2 bg-blue-600 hover:bg-blue-700 rounded-full px-8"
            >
              <RefreshCw className="h-4 w-4" /> Odśwież aplikację
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
