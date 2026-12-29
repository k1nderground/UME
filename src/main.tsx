import { createRoot } from "react-dom/client";
import { App } from "./App";
import { init } from "./store";
void init().then(() =>
  createRoot(document.getElementById("root")!).render(<App />),
);
