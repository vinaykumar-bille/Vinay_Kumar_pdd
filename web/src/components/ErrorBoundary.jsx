import React from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-[#F5F7F9] flex items-center justify-center px-4 py-16">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-8 text-center shadow-sm space-y-4">
            <div className="w-12 h-12 mx-auto rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[#15324F]">Something Went Wrong</h1>
            <p className="text-sm text-slate-600">
              MediFlow AI encountered an unexpected issue while displaying this screen.
            </p>
            <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-2.5 break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#087F8C] hover:bg-[#066a75] text-white text-sm font-semibold rounded-lg transition"
            >
              <RotateCcw className="w-4 h-4" />
              Return to Home
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
