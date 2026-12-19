import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import AppProvider from "./provider/AppProvider.jsx";
import { HelmetProvider } from "react-helmet-async";

// New Vesthub design updated on 2026-12-19

createRoot(document.getElementById("root")).render(
   <StrictMode>
      <HelmetProvider>
         <AppProvider>
            <App />
         </AppProvider>
      </HelmetProvider>
   </StrictMode>,
);
