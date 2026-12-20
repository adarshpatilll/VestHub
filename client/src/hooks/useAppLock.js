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
   clearSessionUnlocked,
   getAppLockGraceMs,
   isAppLockEnabled,
   isMobileOS,
   isSessionUnlocked,
   isWithinUnlockGrace,
   markSessionUnlocked,
   normalizeAppLockGraceMs,
   recordLastActive,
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
   const [graceMs, setGraceMs] = useState(BACKGROUND_LOCK_GRACE_MS);
   const [isLocked, setIsLocked] = useState(false);
   const hiddenAtRef = useRef(null);

   useEffect(() => {
      if (!uid || !mobileSupported) {
         setEnabled(false);
         setGraceMs(BACKGROUND_LOCK_GRACE_MS);
         setIsLocked(false);
         return;
      }

      const active = isAppLockEnabled(uid);
      const userGraceMs = getAppLockGraceMs(uid);
      setEnabled(active);
      setGraceMs(userGraceMs);

      if (!active) {
         setIsLocked(false);
         return;
      }

      // Keep unlocked across page refreshes or within user's configured grace period.
      if (isSessionUnlocked(uid) || isWithinUnlockGrace(uid, userGraceMs)) {
         markSessionUnlocked(uid);
         setIsLocked(false);
      } else {
         setIsLocked(true);
      }
   }, [uid, mobileSupported]);

   useEffect(() => {
      if (!uid || !mobileSupported || !enabled) return;

      const handleHide = () => {
         if (!isLocked) {
            hiddenAtRef.current = Date.now();
            recordLastActive(uid);
         }
      };

      const handleVisibilityChange = () => {
         if (document.visibilityState === "hidden") {
            handleHide();
         } else if (
            document.visibilityState === "visible" &&
            hiddenAtRef.current !== null
         ) {
            const elapsed = Date.now() - hiddenAtRef.current;
            hiddenAtRef.current = null;
            if (elapsed >= graceMs) {
               clearSessionUnlocked(uid);
               setIsLocked(true);
            } else {
               recordLastActive(uid);
            }
         }
      };

      document.addEventListener("visibilitychange", handleVisibilityChange);
      window.addEventListener("pagehide", handleHide);
      return () => {
         document.removeEventListener(
            "visibilitychange",
            handleVisibilityChange,
         );
         window.removeEventListener("pagehide", handleHide);
      };
   }, [uid, mobileSupported, enabled, graceMs, isLocked]);

   const unlock = useCallback(
      async (pin) => {
         if (!uid) {
            return { ok: true, remainingAttempts: 5, lockedUntil: 0 };
         }
         const result = await verifyAppLockPin(uid, pin);
         if (result.ok) {
            markSessionUnlocked(uid);
            setIsLocked(false);
         }
         return result;
      },
      [uid],
   );

   const enableLock = useCallback(
      async (pin, nextGraceMs = BACKGROUND_LOCK_GRACE_MS) => {
         if (!uid) return;
         const normalized = normalizeAppLockGraceMs(nextGraceMs);
         await saveAppLockPin(uid, pin, normalized);
         markSessionUnlocked(uid);
         setGraceMs(normalized);
         setEnabled(true);
         setIsLocked(false);
      },
      [uid],
   );

   const disableLock = useCallback(() => {
      if (!uid) return;
      clearAppLock(uid);
      setGraceMs(BACKGROUND_LOCK_GRACE_MS);
      setEnabled(false);
      setIsLocked(false);
   }, [uid]);

   return {
      mobileSupported,
      enabled,
      graceMs,
      isLocked,
      unlock,
      enableLock,
      disableLock,
   };
}
