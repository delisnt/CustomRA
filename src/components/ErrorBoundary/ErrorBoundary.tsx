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
        <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-400 p-6 text-center">
          <h1 className="text-xl font-bold">Qualcosa è andato storto</h1>
          <p className="max-w-md text-sm">
            Riavvia customRA. Se il problema continua, apri la cartella dei log
            da Impostazioni → Diagnostica.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="bg-slate-200 rounded px-3 py-1"
          >
            Riprova
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
