import { TrendingUp } from "lucide-react";
import { useTheme } from "../context/useTheme";

/**
 * VestHub brand logo using transparent theme-synced PNGs
 * generated from the user's artwork.
 */
export default function VestHubLogo({ showWordmark = true, compact = false }) {
   const { theme } = useTheme();

   if (!showWordmark) {
      return (
         <span className="bg-positive/15 text-positive border-positive/25 flex size-8 shrink-0 items-center justify-center rounded-xl border">
            <TrendingUp size={18} strokeWidth={2.4} />
         </span>
      );
   }

   return (
      <img
         src={theme === "light" ? "/logo-light.png" : "/logo-dark.png"}
         alt="VestHub"
         draggable="false"
         className={
            "w-auto object-contain select-none " + (compact ? "h-9" : "h-11")
         }
      />
   );
}
