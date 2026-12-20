import {
   createContext,
   useCallback,
   useContext,
   useEffect,
   useRef,
   useState,
} from "react";

import {
   BACKGROUND_LOCK_GRACE_MS,
   clearAppLock,
   isAppLockEnabled,
   isMobileOS,
   saveAppLockPin,
   verifyAppLockPin,
} from "../lib/appLock";

export const AppLockContext = createContext(null);

export const useAppLockContext = () => useContext(AppLockContext);

/**
 * Manages mobile-only (Android & iOS) App Lock state for the active user.
 * Locks on initial load when enabled and after returning from background
 * beyond the grace period.
 */
export function useAppLock(user) {
   const uid = user?.uid || null;
   const mobileSupported = isMobileOS();
   const [enabled, setEnabled] = useState(false);
   const [isLocked, setIsLocked] = useState(false);
   const hiddenAtRef = useRef(null);

   useEffect(() => {
      if (!uid || !mobileSupported) {
         setEnabled(false);
         setIsLocked(false);
         return;
      }

      const active = isAppLockEnabled(uid);
      setEnabled(active);
      setIsLocked(active);
   }, [uid, mobileSupported]);

   useEffect(() => {
      if (!uid || !mobileSupported || !enabled) return;

      const handleVisibilityChange = () => {
         if (document.visibilityState === "hidden") {
            hiddenAtRef.current = Date.now();
         } else if (
            document.visibilityState === "visible" &&
            hiddenAtRef.current !== null
         ) {
            const elapsed = Date.now() - hiddenAtRef.current;
            hiddenAtRef.current = null;
            if (elapsed >= BACKGROUND_LOCK_GRACE_MS) {
               setIsLocked(true);
            }
         }
      };

      document.addEventListener("visibilitychange", handleVisibilityChange);
      return () =>
         document.removeEventListener(
            "visibilitychange",
            handleVisibilityChange,
         );
   }, [uid, mobileSupported, enabled]);

   const unlock = useCallback(
      async (pin) => {
         if (!uid) {
            return { ok: true, remainingAttempts: 5, lockedUntil: 0 };
         }
         const result = await verifyAppLockPin(uid, pin);
         if (result.ok) {
            setIsLocked(false);
         }
         return result;
      },
      [uid],
   );

   const enableLock = useCallback(
      async (pin) => {
         if (!uid) return;
         await saveAppLockPin(uid, pin);
         setEnabled(true);
         setIsLocked(false);
      },
      [uid],
   );

   const disableLock = useCallback(() => {
      if (!uid) return;
      clearAppLock(uid);
      setEnabled(false);
      setIsLocked(false);
   }, [uid]);

   return {
      mobileSupported,
      enabled,
      isLocked,
      unlock,
      enableLock,
      disableLock,
   };
}
