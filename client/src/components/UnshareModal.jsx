import { motion } from "framer-motion";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";

const UnshareModal = ({ recipient, onConfirm, onCancel }) => {
   useBodyScrollLock(Boolean(recipient));
   if (!recipient) return null;

   return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/60 backdrop-blur-sm">
         <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="bg-dark text-light hide-scrollbar relative w-[90%] rounded-xl p-4 shadow-xl sm:w-[90%] sm:rounded-2xl sm:p-6 md:w-full md:max-w-md"
         >
            <h2 className="text-light mb-2 text-lg font-semibold">
               Unshare Fund
            </h2>
            <p className="mb-4 text-sm text-muted">
               Are you sure you want to unshare with{" "}
               <span className="font-medium text-brand">
                  {recipient?.name || recipient?.email}
               </span>
               ?
            </p>

            <div className="flex justify-end gap-3">
               <button
                  onClick={onCancel}
                  className="rounded-md border border-line bg-surface-raised px-4 py-2 text-sm font-medium text-light hover:bg-line"
               >
                  Cancel
               </button>
               <button
                  onClick={() => onConfirm(recipient.uid)}
                  className="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800"
               >
                  Confirm
               </button>
            </div>
         </motion.div>
      </div>
   );
};

export default UnshareModal;
