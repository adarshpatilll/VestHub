import { useCallback, useEffect, useRef, useState } from "react";

const PROBE_INTERVAL_MS = 8000;
const PROBE_TIMEOUT_MS = 3500;

/**
 * Tracks real network connectivity using navigator.onLine events
 * combined with a lightweight same-origin reachability probe so
 * virtual adapters (e.g. Windows/WSL/VPN) don't keep status stuck on Online.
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

      const intervalId = window.setInterval(() => {
         if (document.visibilityState === "visible") {
            checkConnectivity();
         }
      }, PROBE_INTERVAL_MS);

      return () => {
         window.removeEventListener("online", handleOnline);
         window.removeEventListener("offline", handleOffline);
         window.removeEventListener("focus", handleVisibilityOrFocus);
         document.removeEventListener(
            "visibilitychange",
            handleVisibilityOrFocus,
         );
         window.clearInterval(intervalId);
      };
   }, [checkConnectivity]);

   return isOnline;
}
