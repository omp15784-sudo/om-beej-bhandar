import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'अज्ञात त्रुटि हुई',
    };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let detail = 'कृपया पेज रीफ्रेश करें या दोबारा कोशिश करें।';
      if (this.state.message.includes('Quota exceeded')) {
        detail =
          'आज की क्लाउड डेटाबेस सीमा (Quota) पूरी हो गई है। यह कल रीसेट हो जाएगी।';
      } else if (this.state.message.includes('insufficient permissions')) {
        detail =
          'डेटाबेस अनुमति नहीं मिली। कृपया सही Google अकाउंट से लॉगिन करके देखें।';
      }
      return (
        <div className="min-h-screen bg-[#f4f6f4] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 border border-[#e2e7e2] shadow-sm text-center space-y-3">
            <h1 className="text-lg font-bold text-slate-900">
              ऐप लोड करने में समस्या आई
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{detail}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 rounded-xl bg-[#1b5e20] text-white text-sm font-semibold hover:bg-[#144a18] transition-colors"
            >
              दोबारा लोड करें
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
