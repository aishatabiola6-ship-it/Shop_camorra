import { createRoot } from "react-dom/client";
import { LazyMotion } from "motion/react";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <LazyMotion features={() => import("./lib/motion-features").then((r) => r.default)} strict>
    <App />
  </LazyMotion>,
);
