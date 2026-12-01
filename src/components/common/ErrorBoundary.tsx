import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || '알 수 없는 오류가 발생했습니다.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Moment Shanti ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-[#FAF7F2] text-[#51483F] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-[#F0E7DB]/80 border border-[#E4DACD] p-6 space-y-4 text-center">
            <AlertTriangle className="w-10 h-10 text-[#9c4c53] mx-auto" />
            <div className="space-y-1">
              <h1 className="font-serif-healing text-xl font-bold">
                화면을 불러오는 중 잠시 문제가 생겼어요
              </h1>
              <p className="text-xs sm:text-sm text-[#6E6256] leading-relaxed">
                네트워크 또는 인증 상태를 다시 확인한 뒤 새로고침해 주세요.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[46px] rounded-2xl bg-[#C3D3B5] hover:bg-[#b5c8a5] text-sm font-bold text-[#51483F] inline-flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>앱 새로고침하기</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
