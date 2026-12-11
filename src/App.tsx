import { useEffect } from "react";
import Dashboard from "./components/Dashboard/Dashboard";
import ErrorBoundary from "./components/ErrorBoundary/ErrorBoundary";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import Overlay from "./pages/Overlay";
import Panel from "./pages/Panel";
import ToastLab from "./pages/ToastLab";
import { loadStoredScheme } from "./utils/uiTheme";

const router = createBrowserRouter([
  {
    path: "/",
    Component: Dashboard,
  },
  {
    path: "/overlay",
    Component: Overlay,
  },
  {
    path: "/panel",
    Component: Panel,
  },
  // Banco di prova visivo dei toast: non esiste nella build di produzione.
  ...(import.meta.env.DEV
    ? [{ path: "/toast-lab", Component: ToastLab }]
    : []),
]);

function App() {
  useEffect(() => {
    void loadStoredScheme();
  }, []);

  return (
    <ErrorBoundary>
      <RouterProvider router={router} />
    </ErrorBoundary>
  );
}

export default App;
