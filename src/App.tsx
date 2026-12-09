import Dashboard from "./components/Dashboard/Dashboard";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import Overlay from "./pages/Overlay";

const router = createBrowserRouter([
  {
    path: "/",
    Component: Dashboard,
  },
  {
    path: "/overlay",
    Component: Overlay,
  },
]);

function App() {
  return <RouterProvider router={router} />;
}

export default App;
