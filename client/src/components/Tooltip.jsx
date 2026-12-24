import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";

const HOVER_OPEN_DELAY_MS = 320;
const FOCUS_OPEN_DELAY_MS = 120;

const supportsHoverPointer = () =>
   typeof window !== "undefined" &&
   typeof window.matchMedia === "function" &&
   window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
   window.matchMedia("(min-width: 768px)").matches;

/**
 * Sleek theme-aware tooltip rendered in a portal with smooth enter/exit
 * animation and hover delay so quick pointer sweeps don't flash it.
 */
export default function Tooltip({
   label,
   side = "bottom",
   disabled = false,
   className = "",
   children,
}) {
   const triggerRef = useRef(null);
   const timerRef = useRef(null);
   const lastTouchTsRef = useRef(0);
   const reduceMotion = usePrefersReducedMotion();
   const [visible, setVisible] = useState(false);
   const [coords, setCoords] = useState({ top: 0, left: 0 });

   const clearPendingTimer = useCallback(() => {
      if (timerRef.current !== null) {
         window.clearTimeout(timerRef.current);
         timerRef.current = null;
      }
   }, []);

   const updatePosition = useCallback(() => {
      const el = triggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const gap = 8;

      if (side === "right") {
         setCoords({
            top: rect.top + rect.height / 2,
            left: rect.right + gap,
         });
      } else if (side === "top") {
         setCoords({
            top: rect.top - gap,
            left: rect.left + rect.width / 2,
         });
      } else {
         setCoords({
            top: rect.bottom + gap,
            left: rect.left + rect.width / 2,
         });
      }
   }, [side]);

   const scheduleShow = (delay) => {
      clearPendingTimer();
      if (
         disabled ||
         !label ||
         Date.now() - lastTouchTsRef.current < 1000 ||
         !supportsHoverPointer()
      ) {
         return;
      }
      timerRef.current = window.setTimeout(() => {
         timerRef.current = null;
         updatePosition();
         setVisible(true);
      }, delay);
   };

   const hide = useCallback(() => {
      clearPendingTimer();
      setVisible(false);
   }, [clearPendingTimer]);

   useEffect(() => {
      if (disabled) hide();
   }, [disabled, hide]);

   useEffect(() => () => clearPendingTimer(), [clearPendingTimer]);

   useEffect(() => {
      if (!visible) return;
      const handleScrollOrResize = () => hide();
      window.addEventListener("scroll", handleScrollOrResize, true);
      window.addEventListener("resize", handleScrollOrResize);
      return () => {
         window.removeEventListener("scroll", handleScrollOrResize, true);
         window.removeEventListener("resize", handleScrollOrResize);
      };
   }, [visible, hide]);

   const positionClass =
      side === "right"
         ? "-translate-y-1/2"
         : side === "top"
           ? "-translate-x-1/2 -translate-y-full"
           : "-translate-x-1/2";

   return (
      <span
         ref={triggerRef}
         onTouchStart={() => {
            lastTouchTsRef.current = Date.now();
            hide();
         }}
         onMouseEnter={() => scheduleShow(HOVER_OPEN_DELAY_MS)}
         onMouseLeave={hide}
         onFocus={(e) => {
            if (e.target?.matches?.(":focus-visible")) {
               scheduleShow(FOCUS_OPEN_DELAY_MS);
            }
         }}
         onBlur={hide}
         className={`inline-flex ${className}`}
      >
         {children}
         {createPortal(
            <AnimatePresence>
               {visible && !disabled && label && (
                  <motion.span
                     role="tooltip"
                     style={{ top: coords.top, left: coords.left }}
                     initial={
                        reduceMotion
                           ? { opacity: 1 }
                           : { opacity: 0, scale: 0.94 }
                     }
                     animate={{ opacity: 1, scale: 1 }}
                     exit={
                        reduceMotion
                           ? { opacity: 0 }
                           : { opacity: 0, scale: 0.96 }
                     }
                     transition={
                        reduceMotion
                           ? { duration: 0 }
                           : { duration: 0.16, ease: "easeOut" }
                     }
                     className={`border-line bg-surface-raised text-light pointer-events-none fixed z-50 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shadow-xl backdrop-blur-md ${positionClass}`}
                  >
                     {label}
                  </motion.span>
               )}
            </AnimatePresence>,
            document.body,
         )}
      </span>
   );
}
