import { createContext, useContext } from "react";

export const THEME_STORAGE_KEY = "vesthub-theme";
export const isTheme = (value) => value === "light" || value === "dark";

export const ThemeContext = createContext(null);

export function useTheme() {
   const value = useContext(ThemeContext);
   if (!value) throw new Error("useTheme requires ThemeProvider");
   return value;
}
