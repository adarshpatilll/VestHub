import { useEffect } from "react";

let lockCount = 0;
let savedBodyOverflow = "";
let savedHtmlOverflow = "";
let savedBodyPaddingRight = "";
let savedHtmlOverscroll = "";

/**
 * Locks background document scrolling while `active` is true.
 * Reference-counted so nested modals safely keep scroll locked until all close.
 */
export function useBodyScrollLock(active = true) {
   useEffect(() => {
      if (!active || typeof document === "undefined") return;

      const { body, documentElement } = document;

      if (lockCount === 0) {
         const scrollbarWidth =
            window.innerWidth - documentElement.clientWidth;

         savedBodyOverflow = body.style.overflow;
         savedHtmlOverflow = documentElement.style.overflow;
         savedBodyPaddingRight = body.style.paddingRight;
         savedHtmlOverscroll = documentElement.style.overscrollBehavior;

         if (scrollbarWidth > 0) {
            body.style.paddingRight = `${scrollbarWidth}px`;
         }
         body.style.overflow = "hidden";
         documentElement.style.overflow = "hidden";
         documentElement.style.overscrollBehavior = "none";
      }

      lockCount += 1;

      return () => {
         lockCount = Math.max(0, lockCount - 1);
         if (lockCount === 0) {
            body.style.overflow = savedBodyOverflow;
            documentElement.style.overflow = savedHtmlOverflow;
            body.style.paddingRight = savedBodyPaddingRight;
            documentElement.style.overscrollBehavior = savedHtmlOverscroll;
         }
      };
   }, [active]);
}
