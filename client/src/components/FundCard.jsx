import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { LineChart, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getPeriodPerformance } from "../lib/periodReturns";
import { useFundsContext } from "../context/FundContext";
import DeleteModal from "./DeleteModal";
import NavTerminalModal from "./NavTerminalModal";
import Tooltip from "./Tooltip";

const number = new Intl.NumberFormat("en-IN", {
   minimumFractionDigits: 2,
   maximumFractionDigits: 2,
});
const valid = (value) =>
   value !== null &&
   value !== undefined &&
   value !== "" &&
   Number.isFinite(Number(value));
const money = (value) =>
   valid(value) ? "₹" + number.format(Number(value)) : "—";
const signedMoney = (value) =>
   valid(value)
      ? (Number(value) >= 0 ? "+" : "−") + money(Math.abs(Number(value)))
      : "—";
const percent = (value) =>
   valid(value)
      ? (Number(value) > 0 ? "+" : "") + Number(value).toFixed(2) + "%"
      : "—";
const tone = (value) =>
   !valid(value) ? "text-muted" : Number(value) >= 0 ? "vh-profit" : "vh-loss";

const FundCard = ({
   filteredFunds = [],
   editMode,
   onEdit,
   editSwitch,
   setActiveCategory,
}) => {
   const { remove } = useFundsContext();
   const [fundToDelete, setFundToDelete] = useState(null);
   const [chartFund, setChartFund] = useState(null);
   const [deleting, setDeleting] = useState(false);
   const handleDelete = async (fund) => {
      if (deleting) return;
      setDeleting(true);
      try {
         await remove(fund.id);
         setActiveCategory?.(null);
         toast.success("Fund deleted.");
         setFundToDelete(null);
      } catch {
         toast.error("Could not delete this fund.");
      } finally {
         setDeleting(false);
      }
   };
   return (
      <>
         <div className="vh-fund-grid">
            {filteredFunds.map((fund) => (
               <article
                  key={fund.id}
                  className="vh-panel vh-fund-card hover:border-brand/35 transition-colors duration-200"
               >
                  <header>
                     <div className="flex items-start justify-between gap-2">
                        <span className="bg-brand/10 text-brand inline-block max-w-full rounded-lg px-2.5 py-1 text-xs font-medium [overflow-wrap:anywhere] capitalize">
                           {fund.category || "Uncategorised"}
                        </span>
                        {Array.isArray(fund.periodNavHistory) &&
                           fund.periodNavHistory.length > 0 && (
                              <Tooltip label="Open NAV chart" side="top">
                                 <button
                                    type="button"
                                    onClick={() => setChartFund(fund)}
                                    aria-label="Open NAV chart"
                                    className="vh-chip hover:border-brand/40 hover:text-light inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1 text-xs transition-colors"
                                 >
                                    <LineChart size={13} />
                                    <span>Chart</span>
                                 </button>
                              </Tooltip>
                           )}
                     </div>
                     <h3 className="text-light mt-3 min-h-12 text-base leading-relaxed font-semibold [overflow-wrap:anywhere]">
                        {fund.schemeName || "Unnamed fund"}
                     </h3>
                  </header>
                  <div className="border-line bg-dark/60 my-4 rounded-xl border p-4">
                     <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                           <p className="text-muted text-xs">Current value</p>
                           <p className="mt-1 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere] tabular-nums">
                              {money(fund.currentAmount)}
                           </p>
                        </div>
                        {valid(fund.returns) && (
                           <span
                              className={
                                 "shrink-0 rounded-lg px-2 py-1 text-xs font-semibold tabular-nums " +
                                 (Number(fund.returns) >= 0
                                    ? "bg-positive/12 text-positive"
                                    : "bg-negative/12 text-negative")
                              }
                           >
                              {percent(fund.returns)}
                           </span>
                        )}
                     </div>
                     <p className="text-muted mt-2 text-xs">
                        Overall return on investment
                     </p>
                  </div>
                  <dl className="grid grid-cols-2 gap-4 text-sm">
                     <div className="min-w-0">
                        <dt className="text-muted text-xs">Invested</dt>
                        <dd className="mt-1 font-medium [overflow-wrap:anywhere] tabular-nums">
                           {money(fund.investedAmount)}
                        </dd>
                     </div>
                     <div className="min-w-0">
                        <dt className="text-muted text-xs">Profit / loss</dt>
                        <dd
                           className={
                              "mt-1 font-medium [overflow-wrap:anywhere] tabular-nums " +
                              tone(fund.pnl)
                           }
                        >
                           {signedMoney(fund.pnl)}
                        </dd>
                     </div>
                  </dl>
                  <div className="border-line mt-5 border-t pt-4">
                     <div className="text-muted mb-2 flex justify-between gap-2 text-xs">
                        <span>Period</span>
                        <span>Return · Amount</span>
                     </div>
                     <div className="divide-line/50 divide-y">
                        {[
                           ["1D", "1 day"],
                           ["1W", "1 week"],
                           ["1M", "1 month"],
                        ].map(([period, label]) => {
                           const result = getPeriodPerformance(fund, period);
                           return (
                              <Tooltip
                                 key={period}
                                 className="w-full"
                                 side="top"
                                 label={
                                    result
                                       ? "Compared with NAV on " +
                                         result.referenceDate
                                       : "Historical NAV unavailable"
                                 }
                              >
                                 <div className="vh-period-row w-full">
                                 <span className="text-muted text-sm">
                                    {label}
                                 </span>
                                 <span
                                    className={
                                       "text-right text-sm font-semibold tabular-nums " +
                                       tone(result?.percent)
                                    }
                                 >
                                    {percent(result?.percent)}
                                 </span>
                                 <span
                                    className={
                                       "text-right text-sm [overflow-wrap:anywhere] tabular-nums " +
                                       tone(result?.amount)
                                    }
                                 >
                                    {signedMoney(result?.amount)}
                                 </span>
                                 </div>
                              </Tooltip>
                           );
                        })}
                     </div>
                     <p className="text-muted mt-2 text-[11px] leading-relaxed">
                        NAV change using current units. — means unavailable.
                     </p>
                  </div>
                  <dl className="border-line mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-4 text-sm">
                     <div className="min-w-0">
                        <dt className="text-muted text-xs">Folio</dt>
                        <dd className="mt-1 [overflow-wrap:anywhere]">
                           {fund.folioNumber || "—"}
                        </dd>
                     </div>
                     <div className="min-w-0">
                        <dt className="text-muted text-xs">Units</dt>
                        <dd className="mt-1 [overflow-wrap:anywhere] tabular-nums">
                           {valid(fund.units)
                              ? Number(fund.units).toLocaleString("en-IN", {
                                   maximumFractionDigits: 4,
                                })
                              : "—"}
                        </dd>
                     </div>
                     <div className="min-w-0">
                        <dt className="text-muted text-xs">Latest NAV</dt>
                        <dd className="mt-1 [overflow-wrap:anywhere] tabular-nums">
                           {money(fund.nav)}
                        </dd>
                     </div>
                     <div className="min-w-0">
                        <dt className="text-muted text-xs">NAV date</dt>
                        <dd className="mt-1 [overflow-wrap:anywhere]">
                           {fund.navDate || "—"}
                        </dd>
                     </div>
                  </dl>
                  {editMode && (
                     <div className="mt-auto flex gap-2 pt-5">
                        <button
                           type="button"
                           className="vh-chip hover:border-brand/40 hover:text-light flex flex-1 items-center justify-center gap-2 transition-colors"
                           onClick={() =>
                              editSwitch
                                 ? onEdit?.(fund)
                                 : toast.warning(
                                      "Enable edit mode in account settings.",
                                   )
                           }
                        >
                           <Pencil size={14} /> Edit
                        </button>
                        <button
                           type="button"
                           className="vh-chip text-vh-red flex flex-1 items-center justify-center gap-2 border-rose-500/25 bg-rose-500/10 transition-colors hover:bg-rose-500/20"
                           onClick={() =>
                              editSwitch
                                 ? setFundToDelete(fund)
                                 : toast.warning(
                                      "Enable edit mode in account settings.",
                                   )
                           }
                        >
                           <Trash2 size={14} /> Delete
                        </button>
                     </div>
                  )}
               </article>
            ))}
         </div>

         {fundToDelete && (
            <DeleteModal
               fund={fundToDelete}
               deleting={deleting}
               onCancel={() => !deleting && setFundToDelete(null)}
               onConfirm={handleDelete}
            />
         )}

         <AnimatePresence>
            {chartFund && (
               <NavTerminalModal
                  key={chartFund.id || chartFund.amfiCode}
                  fund={chartFund}
                  onClose={() => setChartFund(null)}
               />
            )}
         </AnimatePresence>
      </>
   );
};
export default FundCard;
