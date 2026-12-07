import "./App.css";
import Main from "./routes/Main";
import { createHashRouter, RouterProvider } from "react-router";
import SnipOverlay from "./routes/Snip/SnipOverlay";

const router = createHashRouter([
  { path: "/", element: <Main /> },
  { path: "/snip", element: <SnipOverlay /> },
]);

function App() {
  return <RouterProvider router={router} />
}

export default App;
