import { useCallback, useEffect, useRef, useState } from "react";

const PROBE_TIMEOUT_MS = 6000;
const RETRY_DELAY_MS = 1200;
const OFFLINE_RECHECK_MS = 10000;

/**
 * Tracks real network connectivity using navigator.onLine events
 * combined with a lightweight same-origin reachability probe.
 * Includes a retry on transient mobile network handoffs and
 * automatic recovery polling when marked offline while navigator.onLine is true.
 */
export function useOnlineStatus() {
   const [isOnline, setIsOnline] = useState(() =>
      typeof navigator !== "undefined" ? navigator.onLine : true,
   );
   const probingRef = useRef(false);
   const mountedRef = useRef(true);

   const runSingleProbe = async () => {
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
         return true;
      } catch {
         return false;
      } finally {
         window.clearTimeout(timeoutId);
      }
   };

   const checkConnectivity = useCallback(async () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
         if (mountedRef.current) setIsOnline(false);
         return;
      }

      if (probingRef.current) return;
      probingRef.current = true;

      try {
         let reachable = await runSingleProbe();

         // Mobile radios often fail the first probe right after waking from background
         // or switching Wi-Fi <-> 4G/5G; retry once before marking offline.
         if (
            !reachable &&
            mountedRef.current &&
            (typeof navigator === "undefined" || navigator.onLine)
         ) {
            await new Promise((resolve) =>
               window.setTimeout(resolve, RETRY_DELAY_MS),
            );
            if (
               mountedRef.current &&
               (typeof navigator === "undefined" || navigator.onLine)
            ) {
               reachable = await runSingleProbe();
            }
         }

         if (mountedRef.current) {
            setIsOnline(reachable);
         }
      } finally {
         probingRef.current = false;
      }
   }, []);

   useEffect(() => {
      mountedRef.current = true;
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
         mountedRef.current = false;
         window.removeEventListener("online", handleOnline);
         window.removeEventListener("offline", handleOffline);
         window.removeEventListener("focus", handleVisibilityOrFocus);
         document.removeEventListener(
            "visibilitychange",
            handleVisibilityOrFocus,
         );
      };
   }, [checkConnectivity]);

   // Auto-recover without requiring a page refresh if a transient probe failed.
   useEffect(() => {
      if (isOnline) return;
      const intervalId = window.setInterval(() => {
         if (
            document.visibilityState === "visible" &&
            (typeof navigator === "undefined" || navigator.onLine)
         ) {
            checkConnectivity();
         }
      }, OFFLINE_RECHECK_MS);

      return () => window.clearInterval(intervalId);
   }, [isOnline, checkConnectivity]);

   return isOnline;
}
