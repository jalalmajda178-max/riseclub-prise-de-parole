import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Une erreur inattendue est survenue.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage =
        'Une erreur est survenue lors du chargement des données.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error?.includes('Missing or insufficient permissions')) {
          friendlyMessage =
            'Accès refusé : seul le compte organisateur autorisé peut consulter ces données.';
        } else if (parsed?.error) {
          friendlyMessage = parsed.error;
        }
      } catch {
        friendlyMessage = this.state.errorMessage;
      }

      return (
        <div className="min-h-dvh bg-[#F7F6F2] text-[#0F1B33] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5E2D9] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#0F1B33]">
              Erreur d’application
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-[#0F1B33] text-white text-sm font-semibold hover:bg-[#192A4D] transition-colors"
            >
              Recharger la page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
