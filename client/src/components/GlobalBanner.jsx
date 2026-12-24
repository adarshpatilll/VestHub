import { useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Info, X } from "lucide-react";
import { useAuthContext } from "../context/AuthContext";
import { useTheme } from "../context/useTheme";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import Tooltip from "./Tooltip";

const GlobalBanner = () => {
   const { banner } = useAuthContext();
   const { theme } = useTheme();
   const reduceMotion = usePrefersReducedMotion();
   const [dismissedMsg, setDismissedMsg] = useState("");

   const isExpired =
      banner?.expiresAt && banner.expiresAt.getTime() <= Date.now();

   if (
      !banner?.enabled ||
      isExpired ||
      !banner?.message ||
      dismissedMsg === banner.message
   ) {
      return null;
   }

   const isWarning = banner.type === "warning";
   const isLight = theme === "light";

   return (
      <motion.div
         role="status"
         initial={reduceMotion ? false : { opacity: 0, y: -6 }}
         animate={{ opacity: 1, y: 0 }}
         transition={{ duration: reduceMotion ? 0 : 0.22 }}
         className={
            "relative mb-5 flex items-center justify-between gap-3 overflow-hidden rounded-2xl border bg-gradient-to-r px-4 py-3 text-xs shadow-lg sm:text-sm " +
            (isWarning
               ? isLight
                  ? "border-amber-500/45 from-amber-500/18 via-yellow-400/14 to-orange-500/16 text-amber-950 shadow-amber-500/10"
                  : "border-amber-400/45 from-amber-500/22 via-yellow-500/10 to-orange-500/20 text-amber-100 shadow-amber-500/5"
               : isLight
                 ? "border-sky-500/40 from-sky-500/16 via-blue-500/10 to-indigo-500/16 text-slate-900 shadow-sky-500/10"
                 : "text-light border-sky-400/40 from-sky-500/20 via-blue-500/10 to-indigo-500/20 shadow-sky-500/5")
         }
      >
         {/* Left glowing accent bar */}
         <span
            aria-hidden="true"
            className={
               "absolute inset-y-2 left-0 w-1 rounded-r-full " +
               (isWarning
                  ? isLight
                     ? "bg-amber-600"
                     : "bg-amber-400"
                  : isLight
                    ? "bg-sky-600"
                    : "bg-sky-400")
            }
         />

         {/* Left-to-Right highlight shimmer sweep */}
         {!reduceMotion && (
            <motion.span
               aria-hidden="true"
               initial={{ x: "-120%" }}
               animate={{ x: "220%" }}
               transition={{
                  duration: 2.8,
                  repeat: Infinity,
                  repeatDelay: 2.2,
                  ease: "easeInOut",
               }}
               className={
                  "pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent to-transparent " +
                  (isWarning
                     ? isLight
                        ? "via-amber-500/20"
                        : "via-amber-300/18"
                     : isLight
                       ? "via-sky-500/20"
                       : "via-sky-300/18")
               }
            />
         )}

         <div className="relative z-10 flex items-start gap-2.5 pl-1.5">
            {isWarning ? (
               <AlertTriangle
                  size={16}
                  className={
                     "mt-0.5 shrink-0 " +
                     (isLight ? "text-amber-600" : "text-amber-400")
                  }
               />
            ) : (
               <Info
                  size={16}
                  className={
                     "mt-0.5 shrink-0 " +
                     (isLight ? "text-sky-600" : "text-sky-400")
                  }
               />
            )}
            <p className="leading-relaxed font-medium">{banner.message}</p>
         </div>

         <Tooltip label="Dismiss" side="bottom">
            <button
               type="button"
               onClick={() => setDismissedMsg(banner.message)}
               aria-label="Dismiss announcement"
               className="text-muted hover:text-light relative z-10 shrink-0 rounded-lg p-1 transition-colors"
            >
               <X size={15} />
            </button>
         </Tooltip>
      </motion.div>
   );
};

export default GlobalBanner;
