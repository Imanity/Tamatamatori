import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { initializeLanguage } from "./ui/common/Language";
import "maplibre-gl/dist/maplibre-gl.css";
import "./styles/index.css";
import "./ui/map/map.css";
import "./render/scene/terrain.css";

await initializeLanguage();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
