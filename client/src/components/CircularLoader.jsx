/* Previous circular loader
import { Loader2 } from "lucide-react";

const CircularLoader = ({ label = "Loading..." }) => {
   return (
      <div className="flex min-h-[45vh] w-full flex-col items-center justify-center gap-3 py-12 text-center">
         <Loader2 className="text-brand h-8 w-8 animate-spin" />
         {label && <p className="text-muted text-sm">{label}</p>}
      </div>
   );
};

export default CircularLoader;
*/

import { motion } from "framer-motion";
import { TrendingUp } from "lucide-react";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";

const bars = [
   { height: 10, delay: 0 },
   { height: 16, delay: 0.1 },
   { height: 13, delay: 0.2 },
   { height: 21, delay: 0.3 },
   { height: 27, delay: 0.4 },
];

const CircularLoader = ({ label = "Loading...", compact = false }) => {
   const reduceMotion = usePrefersReducedMotion();

   return (
      <div
         role="status"
         className={`${
            compact
               ? "inline-flex items-center gap-3 text-left"
               : "flex min-h-[45vh] w-full flex-col items-center justify-center gap-3 py-12 text-center"
         } fixed top-0 right-0 bottom-0 left-0`}
      >
         {/* VestHub activity loader */}
         <div
            aria-hidden="true"
            className="border-line bg-surface flex shrink-0 items-center gap-2.5 rounded-2xl border p-2.5"
         >
            <span className="bg-brand-soft text-brand flex size-8 items-center justify-center rounded-xl">
               <TrendingUp size={18} strokeWidth={2} />
            </span>
            <div className="border-line flex h-8 items-end gap-1 border-b pb-0.5">
               {bars.map(({ height, delay }, index) => (
                  <motion.span
                     key={height}
                     className={
                        "w-1 origin-bottom rounded-full " +
                        (index === bars.length - 1 ? "bg-positive" : "bg-brand")
                     }
                     style={{ height }}
                     initial={
                        reduceMotion ? false : { scaleY: 0.5, opacity: 0.55 }
                     }
                     animate={
                        reduceMotion
                           ? { scaleY: 1, opacity: 1 }
                           : { scaleY: [0.5, 1, 0.5], opacity: [0.55, 1, 0.55] }
                     }
                     transition={
                        reduceMotion
                           ? { duration: 0 }
                           : {
                                duration: 1.15,
                                delay,
                                repeat: Infinity,
                                ease: "easeInOut",
                             }
                     }
                  />
               ))}
            </div>
         </div>
         {label ? (
            <span className="text-muted text-sm">{label}</span>
         ) : (
            <span className="sr-only">Loading</span>
         )}
      </div>
   );
};

export default CircularLoader;
