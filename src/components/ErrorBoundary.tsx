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
      message: error?.message || 'An unexpected runtime error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    // Keep console record for diagnostics without exposing raw stacks to users
    console.error('Eighty 8th Ascent ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex h-screen w-screen flex-col items-center justify-center bg-[#080504] p-6 text-center text-[#FAF5EE]">
          <div className="max-w-md rounded-2xl border border-[#FF6B1A]/35 bg-[#120b08] p-6 shadow-2xl">
            <h1 className="font-display text-2xl font-bold text-[#FDE047]">
              Eighty 8th Ascent
            </h1>
            <p className="mt-2 text-sm text-[#FAF5EE]/75">
              Something interrupted the Spire renderer. Your saved Royal Treasury and Kingdom Forge upgrades remain safe.
            </p>
            <p className="mt-2 font-mono-num text-[11px] text-[#FAF5EE]/45">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 h-10 rounded-xl bg-gradient-to-b from-[#FF7B29] to-[#D94D0C] px-5 text-sm font-bold text-white hover:brightness-110 cursor-pointer"
            >
              Reload Ascent
            </button>
            <p className="mt-4 text-[11px] text-[#FAF5EE]/45">
              © 2026 Vann Family Ventures LLC. All rights reserved.
            </p>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
