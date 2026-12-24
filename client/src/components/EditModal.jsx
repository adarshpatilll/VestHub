import { useEffect, useState } from "react";
import { Edit, Loader2, X } from "lucide-react";
import { getCalculations } from "../lib/getCalculations";
import { toast } from "sonner";
import SearchSelect from "../components/SearchSelect";
import { toTitleCase } from "../lib/toTitleCase";
import { motion, AnimatePresence } from "framer-motion";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import Tooltip from "./Tooltip";

const EditModal = ({
   fund,
   schemes,
   onClose,
   edit,
   categories,
   loading,
   setActiveCategory,
}) => {
   const [loadingNav, setLoadingNav] = useState(false);
   useBodyScrollLock(Boolean(fund));

   // Local state to edit fund
   const [fundDetails, setFundDetails] = useState(fund);

   // Update NAV when scheme changes
   useEffect(() => {
      if (fundDetails.schemeName) {
         setLoadingNav(true);

         const fetchedNav = schemes.find(
            (s) => s.schemeName === fundDetails.schemeName,
         );

         setFundDetails((prev) => ({
            ...prev,
            amfiCode: fetchedNav?.amfiCode ?? prev.amfiCode,
            nav: fetchedNav?.latestNav || prev.nav,
            navDate: fetchedNav?.navDate || prev.navDate,
         }));

         setLoadingNav(false);
      }
   }, [fundDetails.schemeName, schemes]);

   // Auto update calculations
   useEffect(() => {
      if (fundDetails.units && fundDetails.nav && fundDetails.investedAmount) {
         const { currentAmount, pnl, returns } = getCalculations(
            fundDetails.units,
            fundDetails.nav,
            fundDetails.investedAmount,
         );

         setFundDetails((prev) => ({
            ...prev,
            currentAmount: currentAmount,
            pnl,
            returns,
         }));
      }
   }, [fundDetails.units, fundDetails.nav, fundDetails.investedAmount]);

   // Input handler
   const handleChange = (e) => {
      const { name, value } = e.target;
      setFundDetails((prev) => ({
         ...prev,
         [name]: value,
      }));
   };

   // Handle Update
   const handleUpdateFund = async () => {
      const requiredFields = [
         "folioNumber",
         "schemeName",
         "category",
         "investedAmount",
         "units",
         "nav",
      ];
      const hasMissing = requiredFields.some(
         (key) =>
            fundDetails[key] === "" ||
            fundDetails[key] === null ||
            fundDetails[key] === undefined,
      );

      if (hasMissing) {
         toast.error("All fields are required");
         return;
      }

      try {
         await edit(fundDetails.id, fundDetails);
         setActiveCategory(null);
         toast.success("Fund updated successfully");
         onClose();
      } catch (error) {
         toast.error(error.message || "Could not update fund.");
      }
   };

   useEffect(() => {
      const onKeyDown = (e) => {
         if (e.key === "Escape" && !loading) onClose?.();
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
   }, [loading, onClose]);

   if (loading) {
      return (
         <div className="fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/70 backdrop-blur-sm">
            <div className="vh-panel flex items-center justify-center gap-3 px-5 py-4">
               <Loader2 className="text-brand h-6 w-6 animate-spin" />{" "}
               <span className="text-light text-sm">Updating fund...</span>
            </div>
         </div>
      );
   }

   return (
      <AnimatePresence>
         <div className="fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/70 p-4 backdrop-blur-sm">
            {/* Animated Modal */}
            <motion.div
               initial={{ opacity: 0, scale: 0.94 }}
               animate={{ opacity: 1, scale: 1 }}
               exit={{ opacity: 0, scale: 0.94 }}
               role="dialog"
               aria-modal="true"
               aria-labelledby="edit-fund-title"
               className="vh-panel flex max-h-[85dvh] w-full max-w-3xl flex-col overflow-hidden shadow-2xl"
            >
               <div className="border-line flex shrink-0 items-center justify-between gap-3 border-b px-5 py-4 sm:px-7">
                  {/* Header */}
                  <div className="flex items-center gap-3">
                     <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft">
                        <Edit size={20} className="text-brand" />
                     </span>
                     <h2
                        id="edit-fund-title"
                        className="text-light text-lg font-semibold sm:text-xl"
                     >
                        Edit Fund
                     </h2>
                  </div>

                  {/* Close button */}
                  <Tooltip label="Close (Esc)" side="bottom">
                     <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close edit modal"
                        className="text-muted hover:bg-surface-raised hover:text-light rounded-lg p-1.5 transition-colors"
                     >
                        <X size={20} />
                     </button>
                  </Tooltip>
               </div>

               {/* Form */}
               <div className="vh-edit-scroll grid min-h-0 grid-cols-2 gap-4 overflow-y-auto overscroll-y-contain px-5 py-5 sm:px-7 md:gap-6">
                  {/* Folio Number */}
                  <div className="col-span-2 flex flex-col md:col-span-1">
                     <label className="text-sm">Folio Number</label>
                     <input
                        type="text"
                        value={fundDetails.folioNumber}
                        name="folioNumber"
                        onChange={handleChange}
                        className="border-line bg-surface-raised mt-1 rounded-lg border p-3"
                     />
                  </div>

                  {/* Scheme Selector */}
                  <div className="col-span-2 flex flex-col md:col-span-1">
                     <SearchSelect
                        label="Scheme Name"
                        defaultValue="Select scheme"
                        value={fundDetails.schemeName}
                        onChange={(val) =>
                           setFundDetails((prev) => ({
                              ...prev,
                              schemeName: val,
                           }))
                        }
                        options={schemes.map((s) => ({
                           label: s.schemeName,
                           value: s.schemeName,
                        }))}
                     />
                  </div>

                  {/* Category Selector */}
                  <div className="col-span-2 flex flex-col md:col-span-1">
                     <SearchSelect
                        label="Category"
                        defaultValue="Select category"
                        value={toTitleCase(fundDetails.category)}
                        allowCreate={true}
                        onChange={(val) =>
                           setFundDetails((prev) => ({
                              ...prev,
                              category: val.toLowerCase(),
                           }))
                        }
                        options={categories.map((c) => ({
                           label: toTitleCase(c.name),
                           value: c.name.toLowerCase(),
                        }))}
                        autoFocus={false}
                     />
                  </div>

                  {/* Invested Amount */}
                  <div className="col-span-2 flex flex-col md:col-span-1">
                     <label className="text-sm">Invested Amount</label>
                     <input
                        type="number"
                        value={fundDetails.investedAmount}
                        name="investedAmount"
                        onChange={handleChange}
                        className="border-line bg-surface-raised mt-1 rounded-lg border p-3"
                     />
                  </div>

                  {/* Units */}
                  <div className="col-span-2 flex flex-col md:col-span-1">
                     <label className="text-sm">Units</label>
                     <input
                        type="number"
                        value={fundDetails.units}
                        name="units"
                        onChange={handleChange}
                        className="border-line bg-surface-raised mt-1 rounded-lg border p-3"
                     />
                  </div>

                  {/* NAV + Date */}
                  <div className="col-span-2 flex flex-col md:col-span-1">
                     <label className="text-sm">NAV</label>
                     <input
                        type="text"
                        value={loadingNav ? "Loading..." : fundDetails.nav}
                        readOnly
                        className="border-line bg-surface-raised mt-1 cursor-not-allowed rounded-lg border p-3"
                     />
                  </div>

                  <div className="col-span-2 flex flex-col md:col-span-1">
                     <label className="text-sm">NAV Date</label>
                     <input
                        type="text"
                        value={fundDetails.navDate}
                        readOnly
                        className="border-line bg-surface-raised mt-1 cursor-not-allowed rounded-lg border p-3"
                     />
                  </div>

                  {/* Current Amount + PnL */}
                  <div className="col-span-2 flex flex-col md:col-span-1">
                     <label className="text-sm">Current Amount</label>
                     <input
                        type="text"
                        value={fundDetails.currentAmount}
                        readOnly
                        className="border-line bg-surface-raised mt-1 cursor-not-allowed rounded-lg border p-3"
                     />
                  </div>

                  <div className="col-span-2 flex flex-col md:col-span-1">
                     <label className="text-sm">PnL</label>
                     <input
                        type="text"
                        value={fundDetails.pnl}
                        readOnly
                        className="border-line bg-surface-raised mt-1 cursor-not-allowed rounded-lg border p-3"
                     />
                  </div>

                  {/* Returns */}
                  <div className="col-span-2 flex flex-col md:col-span-1">
                     <label className="text-sm">Returns %</label>
                     <input
                        type="text"
                        value={
                           fundDetails.returns ? `${fundDetails.returns}%` : ""
                        }
                        readOnly
                        className="border-line bg-surface-raised mt-1 cursor-not-allowed rounded-lg border p-3"
                     />
                  </div>
               </div>

               {/* Cancel and Save changes buttons */}
               <div className="border-line flex shrink-0 flex-wrap justify-end gap-3 border-t px-5 py-4 sm:px-7">
                  <button
                     type="button"
                     onClick={onClose}
                     className="vh-chip hover:text-light px-5 py-2.5 text-sm font-medium"
                  >
                     Cancel
                  </button>
                  <button
                     type="button"
                     onClick={handleUpdateFund}
                     disabled={loading}
                     className="vh-button px-6 py-2.5 text-sm"
                  >
                     {loading ? "Updating..." : "Save changes"}
                  </button>
               </div>
            </motion.div>
         </div>
      </AnimatePresence>
   );
};

export default EditModal;
