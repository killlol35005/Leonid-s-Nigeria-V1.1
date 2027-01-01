import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorText: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorText: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorText: error.message || 'שגיאה בלתי צפויה',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('GAMEZONE ErrorBoundary caught:', error, info);
  }

  private handleReload = () => {
    this.setState({ hasError: false, errorText: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#07090F] text-slate-100 flex items-center justify-center p-6" dir="rtl">
          <div className="max-w-md w-full bg-[#0C101A] border border-white/[0.1] rounded-2xl p-8 text-center space-y-5 shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
            <div className="mx-auto w-12 h-12 rounded-xl bg-red-500/10 border border-red-400/30 flex items-center justify-center text-red-300">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-2xl text-white">אופס, משהו השתבש</h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                התרחשה שגיאה בטעינת הזירה. ניתן לרענן את העמוד כדי להמשיך לשחק בבטחה.
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="gz-btn-primary px-5 py-2.5 text-sm"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              טען מחדש
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
