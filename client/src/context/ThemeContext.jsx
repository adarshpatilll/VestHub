import { useLayoutEffect, useState } from "react";
import { isTheme, THEME_STORAGE_KEY, ThemeContext } from "./useTheme";

const themeMeta = () => document.querySelector('meta[name="theme-color"]');

export function ThemeProvider({ children }) {
   const [theme, setCurrentTheme] = useState(() =>
      document.documentElement.dataset.theme === "light" ? "light" : "dark",
   );

   useLayoutEffect(() => {
      const root = document.documentElement;
      root.dataset.theme = theme;
      const meta = themeMeta();
      const color = meta?.dataset[theme];
      if (meta && color) meta.content = color;
   }, [theme]);

   const setTheme = (value) => {
      if (!isTheme(value)) return;
      setCurrentTheme(value);
      try {
         localStorage.setItem(THEME_STORAGE_KEY, value);
      } catch {
         // Appearance still works for the current session when storage is blocked.
      }
   };

   useLayoutEffect(() => {
      const syncTheme = (event) => {
         if (
            event.storageArea === localStorage &&
            event.key === THEME_STORAGE_KEY
         ) {
            setCurrentTheme(isTheme(event.newValue) ? event.newValue : "dark");
         }
      };
      window.addEventListener("storage", syncTheme);
      return () => window.removeEventListener("storage", syncTheme);
   }, []);

   return (
      <ThemeContext.Provider value={{ theme, setTheme }}>
         {children}
      </ThemeContext.Provider>
   );
}
