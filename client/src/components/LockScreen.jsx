import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Delete, Fingerprint, Loader2, LockKeyhole, LogOut } from "lucide-react";
import { toast } from "sonner";
import { PIN_LENGTH, readAppLockRecord } from "../lib/appLock";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import StartupBackdrop from "./StartupBackdrop";

const KEYPAD_KEYS = [
   "1",
   "2",
   "3",
   "4",
   "5",
   "6",
   "7",
   "8",
   "9",
   null,
   "0",
   "del",
];

export default function LockScreen({
   user,
   onUnlock,
   onSignOut,
   biometricEnabled = false,
   onBiometricUnlock,
}) {
   const reduceMotion = usePrefersReducedMotion();
   const [pin, setPin] = useState("");
   const [error, setError] = useState("");
   const [verifying, setVerifying] = useState(false);
   const [biometricPending, setBiometricPending] = useState(false);
   const [signingOut, setSigningOut] = useState(false);
   const [lockedUntil, setLockedUntil] = useState(() => {
      const record = readAppLockRecord(user?.uid);
      return record?.lockedUntil && record.lockedUntil > Date.now()
         ? record.lockedUntil
         : 0;
   });
   const [secondsLeft, setSecondsLeft] = useState(0);

   useEffect(() => {
      if (!lockedUntil || lockedUntil <= Date.now()) {
         setSecondsLeft(0);
         return;
      }

      const updateCountdown = () => {
         const remaining = Math.ceil((lockedUntil - Date.now()) / 1000);
         if (remaining <= 0) {
            setLockedUntil(0);
            setSecondsLeft(0);
            setError("");
         } else {
            setSecondsLeft(remaining);
         }
      };

      updateCountdown();
      const id = window.setInterval(updateCountdown, 500);
      return () => window.clearInterval(id);
   }, [lockedUntil]);

   const isRateLimited = secondsLeft > 0;

   const handleBiometricUnlock = useCallback(
      async ({ silent = false } = {}) => {
         if (
            !biometricEnabled ||
            !onBiometricUnlock ||
            biometricPending ||
            verifying ||
            isRateLimited
         ) {
            return;
         }
         setBiometricPending(true);
         if (!silent) setError("");
         try {
            const ok = await onBiometricUnlock();
            if (!ok && !silent) {
               setError("Biometric verification failed. Use your PIN.");
            }
         } catch (err) {
            if (
               !silent &&
               err?.name !== "NotAllowedError" &&
               err?.name !== "AbortError"
            ) {
               setError("Could not verify biometrics. Use your PIN.");
            }
         } finally {
            setBiometricPending(false);
         }
      },
      [
         biometricEnabled,
         onBiometricUnlock,
         biometricPending,
         verifying,
         isRateLimited,
      ],
   );

   useEffect(() => {
      if (biometricEnabled && !isRateLimited) {
         handleBiometricUnlock({ silent: true });
      }
      // Run once when LockScreen mounts for a biometric-enabled account.
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, []);

   const submitPin = useCallback(
      async (candidate) => {
         if (verifying || isRateLimited) return;
         setVerifying(true);
         setError("");

         try {
            const result = await onUnlock(candidate);
            if (!result.ok) {
               setPin("");
               if (result.lockedUntil && result.lockedUntil > Date.now()) {
                  setLockedUntil(result.lockedUntil);
                  setError("Too many incorrect attempts.");
               } else {
                  setError(
                     result.remainingAttempts > 0
                        ? `Incorrect PIN (${result.remainingAttempts} ${result.remainingAttempts === 1 ? "attempt" : "attempts"} left)`
                        : "Incorrect PIN",
                  );
               }
            }
         } catch {
            setPin("");
            setError("Unable to verify PIN. Please try again.");
         } finally {
            setVerifying(false);
         }
      },
      [verifying, isRateLimited, onUnlock],
   );

   const appendDigit = useCallback(
      (digit) => {
         if (verifying || isRateLimited || pin.length >= PIN_LENGTH) return;
         const next = pin + digit;
         setPin(next);
         setError("");
         if (next.length === PIN_LENGTH) {
            submitPin(next);
         }
      },
      [verifying, isRateLimited, pin, submitPin],
   );

   const removeDigit = useCallback(() => {
      if (verifying || isRateLimited || pin.length === 0) return;
      setPin((prev) => prev.slice(0, -1));
      setError("");
   }, [verifying, isRateLimited, pin.length]);

   useEffect(() => {
      const handleKeyDown = (e) => {
         if (/^\d$/.test(e.key)) {
            appendDigit(e.key);
         } else if (e.key === "Backspace") {
            removeDigit();
         }
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
   }, [appendDigit, removeDigit]);

   const handleSignOut = async () => {
      if (signingOut) return;
      setSigningOut(true);
      try {
         await onSignOut();
         toast.success("Signed out successfully");
      } catch {
         toast.error("Could not sign out. Please try again.");
      } finally {
         setSigningOut(false);
      }
   };

   return (
      <section className="bg-dark fixed inset-0 z-50 isolate flex h-dvh w-full items-center justify-center overflow-y-auto overscroll-none px-5 py-8">
         <StartupBackdrop reduceMotion={reduceMotion} />

         <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.3 }}
            className="vh-panel relative z-10 flex w-full max-w-sm flex-col items-center px-6 py-8 text-center shadow-2xl"
         >
            <span className="bg-brand/15 text-brand mb-4 flex size-12 items-center justify-center rounded-2xl">
               <LockKeyhole size={22} />
            </span>

            <h1 className="text-light text-xl font-semibold tracking-tight">
               VestHub Locked
            </h1>
            <p className="text-muted mt-1 max-w-full truncate text-xs">
               {user?.email || "Enter your 4-digit PIN to continue"}
            </p>

            {/* PIN Dots */}
            <div
               aria-label="PIN entry"
               className="mt-6 flex items-center justify-center gap-4"
            >
               {Array.from({ length: PIN_LENGTH }).map((_, idx) => {
                  const filled = idx < pin.length;
                  return (
                     <span
                        key={idx}
                        className={`size-3.5 rounded-full border transition-all duration-150 ${
                           filled
                              ? "border-brand bg-brand scale-110"
                              : "border-line bg-surface-raised"
                        }`}
                     />
                  );
               })}
            </div>

            {/* Feedback / Cooldown */}
            <div className="mt-4 flex min-h-5 items-center justify-center">
               {verifying ? (
                  <span className="text-muted flex items-center gap-1.5 text-xs">
                     <Loader2 className="h-3.5 w-3.5 animate-spin" />
                     Verifying...
                  </span>
               ) : isRateLimited ? (
                  <p className="text-vh-red text-xs font-medium">
                     Too many attempts. Try again in {secondsLeft}s
                  </p>
               ) : error ? (
                  <p className="text-vh-red text-xs font-medium">{error}</p>
               ) : (
                  <p className="text-muted text-xs">Enter 4-digit PIN</p>
               )}
            </div>

            {/* Numeric Keypad */}
            <div className="mt-6 grid w-full max-w-[260px] grid-cols-3 gap-3">
               {KEYPAD_KEYS.map((key, index) => {
                  if (key === null) {
                     return <div key={`empty-${index}`} aria-hidden="true" />;
                  }

                  if (key === "del") {
                     return (
                        <button
                           key="del"
                           type="button"
                           aria-label="Delete digit"
                           disabled={
                              verifying || isRateLimited || pin.length === 0
                           }
                           onClick={removeDigit}
                           className="border-line bg-surface-raised text-muted hover:text-light active:bg-brand-soft flex h-14 items-center justify-center rounded-2xl border transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                        >
                           <Delete size={20} />
                        </button>
                     );
                  }

                  return (
                     <button
                        key={key}
                        type="button"
                        disabled={verifying || isRateLimited}
                        onClick={() => appendDigit(key)}
                        className="border-line bg-surface-raised text-light hover:border-brand/50 active:bg-brand-soft active:text-brand flex h-14 items-center justify-center rounded-2xl border text-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                     >
                        {key}
                     </button>
                  );
               })}
            </div>

            {biometricEnabled && !isRateLimited && (
               <button
                  type="button"
                  onClick={() => handleBiometricUnlock({ silent: false })}
                  disabled={biometricPending || verifying}
                  className="border-brand/35 bg-brand/10 text-brand hover:bg-brand/15 mt-5 flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium transition-colors disabled:opacity-50"
               >
                  {biometricPending ? (
                     <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                     <Fingerprint className="h-4 w-4" />
                  )}
                  {biometricPending
                     ? "Checking biometrics..."
                     : "Unlock with Biometrics"}
               </button>
            )}

            <button
               type="button"
               onClick={handleSignOut}
               disabled={signingOut}
               className="text-muted hover:text-vh-red mt-7 flex items-center gap-1.5 text-xs font-medium transition-colors disabled:opacity-50"
            >
               {signingOut ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
               ) : (
                  <LogOut className="h-3.5 w-3.5" />
               )}
               {signingOut ? "Signing out..." : "Forgot PIN? Sign out"}
            </button>
         </motion.div>
      </section>
   );
}
