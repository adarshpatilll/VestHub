import { useCallback, useEffect, useRef, useState } from "react";

const PROBE_TIMEOUT_MS = 3500; // Timeout for the reachability probe in 3.5 seconds

/**
 * Tracks real network connectivity using navigator.onLine events
 * combined with a lightweight same-origin reachability probe on
 * mount, focus, visibility change, and online events.
 */
export function useOnlineStatus() {
   const [isOnline, setIsOnline] = useState(() =>
      typeof navigator !== "undefined" ? navigator.onLine : true,
   );
   const probingRef = useRef(false);

   const checkConnectivity = useCallback(async () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
         setIsOnline(false);
         return;
      }

      if (probingRef.current) return;
      probingRef.current = true;

      const controller = new AbortController();
      const timeoutId = window.setTimeout(
         () => controller.abort(),
         PROBE_TIMEOUT_MS,
      );

      try {
         await fetch(`/__ping__?t=${Date.now()}`, {
            method: "HEAD",
            cache: "no-store",
            signal: controller.signal,
         });
         setIsOnline(true);
      } catch {
         setIsOnline(false);
      } finally {
         window.clearTimeout(timeoutId);
         probingRef.current = false;
      }
   }, []);

   useEffect(() => {
      checkConnectivity();

      const handleOnline = () => checkConnectivity();
      const handleOffline = () => setIsOnline(false);
      const handleVisibilityOrFocus = () => {
         if (document.visibilityState === "visible") {
            checkConnectivity();
         }
      };

      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
      window.addEventListener("focus", handleVisibilityOrFocus);
      document.addEventListener("visibilitychange", handleVisibilityOrFocus);

      return () => {
         window.removeEventListener("online", handleOnline);
         window.removeEventListener("offline", handleOffline);
         window.removeEventListener("focus", handleVisibilityOrFocus);
         document.removeEventListener(
            "visibilitychange",
            handleVisibilityOrFocus,
         );
      };
   }, [checkConnectivity]);

   return isOnline;
}
