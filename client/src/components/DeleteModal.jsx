import { useEffect } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";

const DeleteModal = ({ fund, onConfirm, onCancel, deleting = false }) => {
   useBodyScrollLock(Boolean(fund));
   useEffect(() => {
      if (!fund) return;
      const onKeyDown = (e) => {
         if (e.key === "Escape" && !deleting) onCancel?.();
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
   }, [fund, deleting, onCancel]);

   if (!fund) return null;

   return (
      <div
         className="fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/70 p-4 backdrop-blur-sm"
         onClick={() => !deleting && onCancel?.()}
      >
         <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-fund-title"
            className="vh-panel relative w-full max-w-md p-6 shadow-2xl"
         >
            <div className="mb-4 flex items-center gap-3">
               <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-vh-red">
                  <AlertTriangle size={20} />
               </span>
               <h2 id="delete-fund-title" className="text-lg font-semibold text-light">
                  Delete fund
               </h2>
            </div>
            <p className="mb-6 text-sm leading-relaxed text-muted">
               Are you sure you want to delete{" "}
               <span className="font-medium text-brand">
                  {fund.schemeName}
               </span>
               ? This action cannot be undone.
            </p>

            <div className="flex justify-end gap-3">
               <button
                  type="button"
                  disabled={deleting}
                  onClick={onCancel}
                  className="vh-chip px-4 py-2.5 text-sm font-medium transition-colors hover:text-light disabled:opacity-50"
               >
                  Cancel
               </button>
               <button
                  type="button"
                  disabled={deleting}
                  onClick={() => onConfirm(fund)}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-800 disabled:opacity-60"
               >
                  {deleting && <Loader2 size={15} className="animate-spin" />}
                  {deleting ? "Deleting..." : "Delete"}
               </button>
            </div>
         </motion.div>
      </div>
   );
};

export default DeleteModal;
