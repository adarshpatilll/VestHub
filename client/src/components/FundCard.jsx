import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getPeriodPerformance } from "../lib/periodReturns";
import { useFundsContext } from "../context/FundContext";
import DeleteModal from "./DeleteModal";

const number = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const valid = (value) => value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
const money = (value) => valid(value) ? "₹" + number.format(Number(value)) : "—";
const signedMoney = (value) => valid(value) ? (Number(value) >= 0 ? "+" : "−") + money(Math.abs(Number(value))) : "—";
const percent = (value) => valid(value) ? (Number(value) > 0 ? "+" : "") + Number(value).toFixed(2) + "%" : "—";
const tone = (value) => !valid(value) ? "text-muted" : Number(value) >= 0 ? "vh-profit" : "vh-loss";

const FundCard = ({ filteredFunds = [], editMode, onEdit, editSwitch, setActiveCategory }) => {
   const { remove } = useFundsContext();
   const [fundToDelete, setFundToDelete] = useState(null);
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
               <article key={fund.id} className="vh-panel vh-fund-card">
                  <header>
                     <span className="inline-block max-w-full rounded-lg bg-brand/10 px-2.5 py-1 text-xs font-medium capitalize text-brand [overflow-wrap:anywhere]">{fund.category || "Uncategorised"}</span>
                     <h3 className="mt-3 min-h-12 text-base font-semibold leading-relaxed text-light [overflow-wrap:anywhere]">{fund.schemeName || "Unnamed fund"}</h3>
                  </header>
                  <div className="my-4 rounded-xl border border-line bg-dark/60 p-4">
                     <p className="text-xs text-muted">Current value</p>
                     <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums [overflow-wrap:anywhere]">{money(fund.currentAmount)}</p>
                     <p className={"mt-2 text-sm font-medium tabular-nums " + tone(fund.returns)}>{percent(fund.returns)} <span className="font-normal text-muted">overall return</span></p>
                  </div>
                  <dl className="grid grid-cols-2 gap-4 text-sm">
                     <div className="min-w-0"><dt className="text-xs text-muted">Invested</dt><dd className="mt-1 font-medium tabular-nums [overflow-wrap:anywhere]">{money(fund.investedAmount)}</dd></div>
                     <div className="min-w-0"><dt className="text-xs text-muted">Profit / loss</dt><dd className={"mt-1 font-medium tabular-nums [overflow-wrap:anywhere] " + tone(fund.pnl)}>{signedMoney(fund.pnl)}</dd></div>
                  </dl>
                  <div className="mt-5 border-t border-line pt-4">
                     <div className="mb-2 flex justify-between gap-2 text-xs text-muted"><span>Period</span><span>Return · Amount</span></div>
                     <div className="space-y-1">
                        {[["1D", "1 day"], ["1W", "1 week"], ["1M", "1 month"]].map(([period, label]) => {
                           const result = getPeriodPerformance(fund, period);
                           return (
                              <div key={period} className="vh-period-row" title={result ? "Compared with NAV on " + result.referenceDate : "Historical NAV unavailable"}>
                                 <span className="text-sm text-muted">{label}</span>
                                 <span className={"text-right text-sm font-semibold tabular-nums " + tone(result?.percent)}>{percent(result?.percent)}</span>
                                 <span className={"text-right text-sm tabular-nums [overflow-wrap:anywhere] " + tone(result?.amount)}>{signedMoney(result?.amount)}</span>
                              </div>
                           );
                        })}
                     </div>
                     <p className="mt-2 text-[11px] leading-relaxed text-muted">NAV change using current units. — means unavailable.</p>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-sm">
                     <div className="min-w-0"><dt className="text-xs text-muted">Folio</dt><dd className="mt-1 [overflow-wrap:anywhere]">{fund.folioNumber || "—"}</dd></div>
                     <div className="min-w-0"><dt className="text-xs text-muted">Units</dt><dd className="mt-1 tabular-nums [overflow-wrap:anywhere]">{valid(fund.units) ? Number(fund.units).toLocaleString("en-IN", { maximumFractionDigits: 4 }) : "—"}</dd></div>
                     <div className="min-w-0"><dt className="text-xs text-muted">Latest NAV</dt><dd className="mt-1 tabular-nums [overflow-wrap:anywhere]">{money(fund.nav)}</dd></div>
                     <div className="min-w-0"><dt className="text-xs text-muted">NAV date</dt><dd className="mt-1 [overflow-wrap:anywhere]">{fund.navDate || "—"}</dd></div>
                  </dl>
                  {editMode && (
                     <div className="mt-auto flex gap-2 pt-5">
                        <button type="button" className="vh-chip flex flex-1 items-center justify-center gap-2" onClick={() => editSwitch ? onEdit?.(fund) : toast.warning("Enable edit mode in account settings.")}><Pencil size={14} /> Edit</button>
                        <button type="button" className="vh-chip flex flex-1 items-center justify-center gap-2 text-vh-red" onClick={() => editSwitch ? setFundToDelete(fund) : toast.warning("Enable edit mode in account settings.")}><Trash2 size={14} /> Delete</button>
                     </div>
                  )}
               </article>
            ))}
         </div>
         {fundToDelete && <DeleteModal fund={fundToDelete} onCancel={() => !deleting && setFundToDelete(null)} onConfirm={handleDelete} />}
      </>
   );
};
export default FundCard;
