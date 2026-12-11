import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";

type Props = {
  children: ReactNode;
};

type State = {
  hasError: boolean;
};

class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Errore di render:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-ink-900 p-6">
          <div className="panel flex max-w-md flex-col items-center gap-4 p-8 text-center">
            <span className="status-dot bg-danger" />
            <h1 className="border-b border-accent/80 pb-1 font-display text-xl font-normal text-accent">
              Qualcosa è andato storto
            </h1>
            <p className="text-sm leading-relaxed text-fg-muted">
              Riavvia customRA. Se il problema continua, apri la cartella dei
              log da Impostazioni → Diagnostica.
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="btn-primary"
            >
              Riprova
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
