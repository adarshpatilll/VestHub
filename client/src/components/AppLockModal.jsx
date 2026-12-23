import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Loader2, LockKeyhole, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import {
   APP_LOCK_TIMING_OPTIONS,
   BACKGROUND_LOCK_GRACE_MS,
   isValidPinFormat,
   PIN_LENGTH,
} from "../lib/appLock";

/**
 * Modal for enabling, changing, or disabling the mobile 4-digit App Lock PIN.
 * Modes: "enable" | "change" | "disable"
 */
export default function AppLockModal({
   open,
   mode = "enable",
   initialGraceMs = BACKGROUND_LOCK_GRACE_MS,
   onVerifyCurrent,
   onEnable,
   onDisable,
   onCancel,
}) {
   const [currentPin, setCurrentPin] = useState("");
   const [newPin, setNewPin] = useState("");
   const [confirmPin, setConfirmPin] = useState("");
   const [selectedGraceMs, setSelectedGraceMs] = useState(initialGraceMs);
   const [error, setError] = useState("");
   const [submitting, setSubmitting] = useState(false);
   useBodyScrollLock(Boolean(open));

   useEffect(() => {
      if (!open) return;
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      setSelectedGraceMs(initialGraceMs);
      setError("");
      setSubmitting(false);

      const onKeyDown = (e) => {
         if (e.key === "Escape" && !submitting) onCancel?.();
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
   }, [open, mode, initialGraceMs, submitting, onCancel]);

   if (!open) return null;

   const isDisable = mode === "disable";
   const isChange = mode === "change";
   const title = isDisable
      ? "Disable App Lock"
      : isChange
        ? "Change App Lock PIN"
        : "Set App Lock PIN";

   const sanitizeDigits = (value) =>
      value.replace(/\D/g, "").slice(0, PIN_LENGTH);

   const handleSubmit = async (e) => {
      e.preventDefault();
      if (submitting) return;
      setError("");

      try {
         setSubmitting(true);

         if (isDisable || isChange) {
            if (!isValidPinFormat(currentPin)) {
               setError("Enter your current 4-digit PIN.");
               return;
            }
            const check = await onVerifyCurrent(currentPin);
            if (!check.ok) {
               if (check.lockedUntil && check.lockedUntil > Date.now()) {
                  const secs = Math.ceil(
                     (check.lockedUntil - Date.now()) / 1000,
                  );
                  setError(`Too many attempts. Try again in ${secs}s.`);
               } else {
                  setError("Current PIN is incorrect.");
               }
               return;
            }
         }

         if (isDisable) {
            onDisable();
            toast.success("App Lock disabled");
            onCancel?.();
            return;
         }

         if (!isValidPinFormat(newPin)) {
            setError("New PIN must be 4 digits.");
            return;
         }

         if (newPin !== confirmPin) {
            setError("PINs do not match.");
            return;
         }

         await onEnable(newPin, selectedGraceMs);
         toast.success(isChange ? "App Lock PIN updated" : "App Lock enabled");
         onCancel?.();
      } catch {
         setError("Could not update App Lock. Please try again.");
      } finally {
         setSubmitting(false);
      }
   };

   return (
      <div
         className="fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/70 p-4 backdrop-blur-sm"
         onClick={() => !submitting && onCancel?.()}
      >
         <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="app-lock-modal-title"
            className="vh-panel relative w-full max-w-md p-6 shadow-2xl"
         >
            <div className="mb-4 flex items-center gap-3">
               <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                     isDisable
                        ? "text-vh-red bg-rose-500/15"
                        : "bg-brand/15 text-brand"
                  }`}
               >
                  {isDisable ? (
                     <ShieldOff size={20} />
                  ) : (
                     <LockKeyhole size={20} />
                  )}
               </span>
               <div>
                  <h2
                     id="app-lock-modal-title"
                     className="text-light text-lg font-semibold"
                  >
                     {title}
                  </h2>
                  <p className="text-muted text-xs">
                     Applies only on Android &amp; iOS devices.
                  </p>
               </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
               {(isDisable || isChange) && (
                  <div>
                     <label
                        htmlFor="current-pin"
                        className="text-muted mb-1.5 block text-xs font-medium"
                     >
                        Current 4-digit PIN
                     </label>
                     <input
                        id="current-pin"
                        type="password"
                        inputMode="numeric"
                        pattern="\d{4}"
                        maxLength={PIN_LENGTH}
                        autoComplete="off"
                        value={currentPin}
                        onChange={(e) =>
                           setCurrentPin(sanitizeDigits(e.target.value))
                        }
                        placeholder="••••"
                        className="vh-input tracking-[0.4em]"
                        autoFocus
                     />
                  </div>
               )}

               {!isDisable && (
                  <>
                     <div>
                        <label
                           htmlFor="new-pin"
                           className="text-muted mb-1.5 block text-xs font-medium"
                        >
                           {isChange ? "New 4-digit PIN" : "Enter 4-digit PIN"}
                        </label>
                        <input
                           id="new-pin"
                           type="password"
                           inputMode="numeric"
                           pattern="\d{4}"
                           maxLength={PIN_LENGTH}
                           autoComplete="off"
                           value={newPin}
                           onChange={(e) =>
                              setNewPin(sanitizeDigits(e.target.value))
                           }
                           placeholder="••••"
                           className="vh-input tracking-[0.4em]"
                           autoFocus={!isChange}
                        />
                     </div>

                     <div>
                        <label
                           htmlFor="confirm-pin"
                           className="text-muted mb-1.5 block text-xs font-medium"
                        >
                           Confirm 4-digit PIN
                        </label>
                        <input
                           id="confirm-pin"
                           type="password"
                           inputMode="numeric"
                           pattern="\d{4}"
                           maxLength={PIN_LENGTH}
                           autoComplete="off"
                           value={confirmPin}
                           onChange={(e) =>
                              setConfirmPin(sanitizeDigits(e.target.value))
                           }
                           placeholder="••••"
                           className="vh-input tracking-[0.4em]"
                        />
                     </div>

                     <div>
                        <p className="text-muted mb-1.5 text-xs font-medium">
                           Auto-lock after leaving or closing app
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                           {APP_LOCK_TIMING_OPTIONS.map((option) => {
                              const active = selectedGraceMs === option.value;
                              return (
                                 <button
                                    key={option.value}
                                    type="button"
                                    onClick={() =>
                                       setSelectedGraceMs(option.value)
                                    }
                                    className={`rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                                       active ? "vh-chip-active" : "vh-chip"
                                    }`}
                                 >
                                    {option.label}
                                 </button>
                              );
                           })}
                        </div>
                     </div>
                  </>
               )}

               {error && (
                  <p className="text-vh-red text-xs font-medium">{error}</p>
               )}

               <div className="flex justify-end gap-3 pt-2">
                  <button
                     type="button"
                     disabled={submitting}
                     onClick={onCancel}
                     className="vh-chip hover:text-light px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-50"
                  >
                     Cancel
                  </button>
                  <button
                     type="submit"
                     disabled={submitting}
                     className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-50 ${
                        isDisable
                           ? "border-negative/35 text-vh-red border bg-red-500/10 hover:bg-red-500/20"
                           : "bg-action text-on-action hover:bg-action-hover"
                     }`}
                  >
                     {submitting && (
                        <Loader2 className="h-4 w-4 animate-spin" />
                     )}
                     {isDisable
                        ? "Disable Lock"
                        : isChange
                          ? "Update PIN"
                          : "Enable Lock"}
                  </button>
               </div>
            </form>
         </motion.div>
      </div>
   );
}
