import React from 'react';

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
      message: error.message || 'حدث خطأ غير متوقع.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center p-6 bg-[#F6F7F5] dark:bg-[#0E1412] text-[#16201B] dark:text-[#EDF2EE]"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#161E1B] border border-[#E4E7E2] dark:border-[#25312C] p-6 space-y-4">
            <h2 className="text-lg font-bold font-display">تعذر إتمام العملية</h2>
            <p className="text-sm text-[#4E5D55] dark:text-[#9EB0A6] leading-relaxed">
              واجه التطبيق خطأ أثناء مزامنة البيانات. يمكنك إعادة تحميل الصفحة للمتابعة بأمان.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-[#0F6B52] text-white text-sm font-semibold hover:bg-[#0C5742] transition-colors"
            >
              إعادة تحميل التطبيق
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
