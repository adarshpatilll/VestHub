import { formatSchemeName } from "../lib/formatSchemeName";
import { formatNumber } from "../lib/formatNumber";
import { Pencil } from "lucide-react";
import { RiDeleteBin6Line } from "react-icons/ri";
import { toast } from "sonner";
import { useFundsContext } from "../context/FundContext";
import React, { useState } from "react";
import DeleteModal from "./DeleteModal";
import { AnimatePresence, motion } from "framer-motion";
import { getPeriodPerformance } from "../lib/periodReturns";

// Formatter for period amount with Indian numbering system and two decimal places
const periodAmountFormatter = new Intl.NumberFormat("en-IN", {
   minimumFractionDigits: 2,
   maximumFractionDigits: 2,
});

const FundCard = ({
   filteredFunds, // Array of filtered fund objects to display
   editMode, // Boolean indicating if edit mode is enabled
   onEdit, // Function to handle edit action for a fund
   editSwitch, // Boolean indicating if edit switch is enabled in account settings
   setActiveCategory, // Function to set the active category (used after deletion)
}) => {
   const { remove } = useFundsContext(); // Get the remove function from the context
   const [showDeleteModal, setShowDeleteModal] = useState(false); // State to control the visibility of the delete modal
   const [fundToDelete, setFundToDelete] = useState(null); // State to keep track of the fund selected for deletion

   // Handle delete button click
   const handleDeleteFund = (fund) => {
      if (!editSwitch) {
         toast.warning(
            "Please enable edit mode in account settings to delete funds.",
         );
         return;
      }
      setFundToDelete(fund);
      setShowDeleteModal(true);
   };

   // Confirm deletion of a fund
   const confirmDelete = async (fund) => {
      try {
         await remove(fund.id);
         setActiveCategory(null);
         toast.success(`Deleted ${formatSchemeName(fund.schemeName)}.`);
      } catch {
         toast.error(`Failed to delete ${formatSchemeName(fund.schemeName)}.`);
      } finally {
         setShowDeleteModal(false);
         setFundToDelete(null);
      }
   };

   return (
      <>
         <motion.div
            className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
            initial="hidden"
            animate="visible"
            variants={{
               hidden: {},
               visible: {
                  transition: { staggerChildren: 0.1 },
               },
            }}
         >
            <AnimatePresence>
               {filteredFunds.map((fund) => {
                  const isProfit = Number(fund.pnl) >= 0;
                  const periodReturns = ["1D", "1W", "1M"].map((period) => ({
                     period,
                     performance: getPeriodPerformance(fund, period),
                  }));

                  return (
                     <motion.div
                        key={fund.id}
                        className={`relative flex flex-col justify-between rounded-2xl border border-neutral-700/60 bg-neutral-900/80 p-4 shadow-lg backdrop-blur-xl transition-all duration-300 hover:border-yellow-500/60 hover:shadow-xl ${editMode ? "mb-3" : ""}`}
                        variants={{
                           hidden: { opacity: 0 },
                           visible: { opacity: 1 },
                        }}
                        transition={{ duration: 0.3 }}
                     >
                        {/* Scheme Name */}
                        <h3 className="mb-2 line-clamp-2 text-lg leading-snug font-semibold text-yellow-500">
                           {formatSchemeName(fund.schemeName)}
                        </h3>

                        {/* Fund Details */}
                        <div className="grid grid-cols-2 gap-2 text-sm">
                           {Object.entries({
                              Folio: fund.folioNumber,
                              Invested: `₹ ${formatNumber(fund.investedAmount)}`,
                              Units: formatNumber(fund.units),
                              NAV: `₹ ${Number(fund.nav).toFixed(2)}`,
                              Current: `₹ ${formatNumber(fund.currentAmount)}`,
                              PnL: {
                                 value: `₹ ${formatNumber(fund.pnl)}`,
                                 className: isProfit
                                    ? "text-emerald-400"
                                    : "text-rose-400",
                              },
                              Returns: {
                                 value: `${formatNumber(fund.returns)}%`,
                                 className: isProfit
                                    ? "text-emerald-400"
                                    : "text-rose-400",
                              },
                              Date: fund.navDate,
                           }).map(([label, data]) => (
                              <React.Fragment key={label}>
                                 <p className="text-gray-400">{label}:</p>
                                 {typeof data === "object" ? (
                                    <p
                                       className={`font-medium ${data.className}`}
                                    >
                                       {data.value}
                                    </p>
                                 ) : (
                                    <p className="text-light">{data}</p>
                                 )}
                              </React.Fragment>
                           ))}
                        </div>

                        {/* Compact period return strip */}
                        <div className="mt-3 border-t border-neutral-800 pt-3">
                           {/* Period Returns Header */}
                           <div className="mb-1.5 flex items-center justify-between">
                              <p className="text-[10px] font-semibold tracking-widest text-neutral-400 uppercase">
                                 Period returns
                              </p>
                              <span className="text-[10px] text-neutral-400">
                                 NAV change
                              </span>
                           </div>
                           {/* Period Returns Grid */}
                           <div className="grid grid-cols-3 gap-2">
                              {periodReturns.map(({ period, performance }) => {
                                 const positive =
                                    performance && performance.percent >= 0;
                                 const colorClass = !performance
                                    ? "text-neutral-500"
                                    : positive
                                      ? "text-emerald-400"
                                      : "text-rose-400";

                                 return (
                                    <div
                                       key={period}
                                       title={
                                          performance
                                             ? `Compared with NAV on ${performance.referenceDate}. Amount uses current units.`
                                             : "Historical NAV is unavailable for this period."
                                       }
                                       className="min-w-0 rounded-xl border border-neutral-800/90 bg-neutral-950/60 px-2.5 py-2"
                                    >
                                       <p className="text-[10px] font-medium text-neutral-400">
                                          {period}
                                       </p>
                                       {performance ? (  
                                          <>
                                             <p
                                                className={`mt-0.5 truncate text-sm leading-tight font-semibold ${colorClass}`}
                                             >
                                                {performance.percent > 0
                                                   ? "+"
                                                   : ""}
                                                {performance.percent.toFixed(2)}
                                                %
                                             </p>
                                             {performance.amount !== null && (
                                                <p
                                                   className={`mt-0.5 truncate text-[10px] leading-tight ${colorClass}`}
                                                >
                                                   {performance.amount >= 0
                                                      ? "+"
                                                      : "-"}
                                                   ₹
                                                   {periodAmountFormatter.format(
                                                      Math.abs(
                                                         performance.amount,
                                                      ),
                                                   )}
                                                </p>
                                             )}
                                          </>
                                       ) : (
                                          <p className="mt-0.5 text-sm leading-tight text-neutral-400">
                                             —
                                          </p>
                                       )}
                                    </div>
                                 );
                              })}
                           </div>
                        </div>

                        {/* Floating Edit/Delete Buttons */}
                        {editMode && (
                           <div className="absolute -bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2">
                              <button
                                 onClick={() => {
                                    if (!editSwitch) {
                                       toast.warning(
                                          "Please enable edit mode in account settings to edit funds.",
                                       );
                                       return;
                                    }
                                    return onEdit?.(fund);
                                 }}
                                 className="group flex items-center gap-1 rounded-md bg-blue-600/80 px-3 py-1 text-xs font-medium text-white shadow-md backdrop-blur-sm transition-all duration-300 hover:bg-blue-500 hover:shadow-blue-400/50"
                              >
                                 <Pencil
                                    size={14}
                                    className="transition-transform group-hover:rotate-12"
                                 />
                                 Edit
                              </button>

                              {/* Delete Button (opens modal) */}
                              <button
                                 onClick={() => handleDeleteFund(fund)}
                                 className="group flex items-center gap-1 rounded-md bg-red-600/80 px-3 py-1 text-xs font-medium text-white shadow-md backdrop-blur-sm transition-all duration-300 hover:bg-red-500 hover:shadow-red-400/50"
                              >
                                 <RiDeleteBin6Line
                                    size={14}
                                    className="transition-transform group-hover:scale-110"
                                 />
                                 Delete
                              </button>
                           </div>
                        )}
                     </motion.div>
                  );
               })}
            </AnimatePresence>
         </motion.div>

         {/* Delete Modal */}
         {showDeleteModal && (
            <DeleteModal
               fund={fundToDelete}
               onCancel={() => {
                  setShowDeleteModal(false);
                  setFundToDelete(null);
               }}
               onConfirm={confirmDelete}
            />
         )}
      </>
   );
};

export default FundCard;
