import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Sleek theme-aware tooltip rendered in a portal so it never clips
 * inside overflow-hidden/scroll containers like the sidebar.
 */
export default function Tooltip({
   label,
   side = "bottom",
   disabled = false,
   className = "",
   children,
}) {
   const triggerRef = useRef(null);
   const [visible, setVisible] = useState(false);
   const [coords, setCoords] = useState({ top: 0, left: 0 });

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

   const show = () => {
      if (disabled || !label) return;
      updatePosition();
      setVisible(true);
   };

   const hide = () => setVisible(false);

   useEffect(() => {
      if (!visible) return;
      const handleScrollOrResize = () => setVisible(false);
      window.addEventListener("scroll", handleScrollOrResize, true);
      window.addEventListener("resize", handleScrollOrResize);
      return () => {
         window.removeEventListener("scroll", handleScrollOrResize, true);
         window.removeEventListener("resize", handleScrollOrResize);
      };
   }, [visible]);

   const positionClass =
      side === "right"
         ? "-translate-y-1/2"
         : side === "top"
           ? "-translate-x-1/2 -translate-y-full"
           : "-translate-x-1/2";

   return (
      <span
         ref={triggerRef}
         onMouseEnter={show}
         onMouseLeave={hide}
         onFocus={show}
         onBlur={hide}
         className={`inline-flex ${className}`}
      >
         {children}
         {visible &&
            !disabled &&
            label &&
            createPortal(
               <span
                  role="tooltip"
                  style={{ top: coords.top, left: coords.left }}
                  className={`border-line bg-surface-raised text-light pointer-events-none fixed z-50 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shadow-xl backdrop-blur-md ${positionClass}`}
               >
                  {label}
               </span>,
               document.body,
            )}
      </span>
   );
}
