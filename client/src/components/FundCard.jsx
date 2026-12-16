import { useState } from "react";
import { Pencil, Trash2, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { formatSchemeName } from "../lib/formatSchemeName";
import { getPeriodPerformance } from "../lib/periodReturns";
import { useFundsContext } from "../context/FundContext";
import DeleteModal from "./DeleteModal";

const number = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (value) => "₹" + number.format(Math.abs(Number(value) || 0));
const signedMoney = (value) => (Number(value) >= 0 ? "+" : "−") + money(value);
const color = (positive) => positive ? "vh-profit" : "vh-loss";

const FundCard = ({ filteredFunds = [], editMode, onEdit, editSwitch, setActiveCategory }) => {
   const { remove } = useFundsContext();
   const [fundToDelete, setFundToDelete] = useState(null);
   const handleDelete = async (fund) => {
      try {
         await remove(fund.id);
         setActiveCategory?.(null);
         toast.success("Fund deleted.");
      } catch {
         toast.error("Could not delete this fund.");
      } finally {
         setFundToDelete(null);
      }
   };
   return (
      <>
         <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredFunds.map((fund) => {
               const positive = Number(fund.pnl) >= 0;
               return (
                  <article key={fund.id} className="vh-panel flex min-w-0 flex-col p-5 transition-colors hover:border-vh-amber/45">
                     <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                           <p className="vh-label mb-2">{fund.category || "MUTUAL FUND"}</p>
                           <h3 className="line-clamp-2 min-h-[3rem] text-base font-semibold leading-snug text-vh-text" title={fund.schemeName}>{formatSchemeName(fund.schemeName)}</h3>
                        </div>
                        <div className="rounded-xl bg-vh-amber/10 p-2.5 text-vh-amber"><TrendingUp size={19} /></div>
                     </div>
                     <div className="mt-5 flex items-end justify-between gap-3">
                        <div><p className="text-xs text-vh-muted">Current value</p><p className="mt-1 text-xl font-semibold tracking-tight text-vh-text">{money(fund.currentAmount)}</p></div>
                        <div className="text-right"><p className="text-xs text-vh-muted">Overall return</p><p className={"mt-1 text-sm font-semibold " + color(positive)}>{positive ? "+" : ""}{Number(fund.returns || 0).toFixed(2)}%</p></div>
                     </div>
                     <div className="mt-4 grid grid-cols-2 gap-3 border-t border-vh-border pt-4 text-sm">
                        <div><p className="text-xs text-vh-muted">Invested</p><p className="mt-1 text-vh-text">{money(fund.investedAmount)}</p></div>
                        <div><p className="text-xs text-vh-muted">Profit / loss</p><p className={"mt-1 " + color(positive)}>{signedMoney(fund.pnl)}</p></div>
                     </div>
                     <div className="mt-4 grid grid-cols-3 gap-2">
                        {["1D", "1W", "1M"].map((period) => {
                           const result = getPeriodPerformance(fund, period);
                           const up = result && result.percent >= 0;
                           return (
                              <div key={period} className="rounded-xl border border-vh-border bg-vh-bg/70 px-2 py-2.5" title={result ? "Since " + result.referenceDate + ". Based on current units." : "Historical NAV unavailable"}>
                                 <p className="text-[10px] font-semibold tracking-wide text-vh-muted">{period}</p>
                                 <p className={"mt-1 text-xs font-semibold " + (!result ? "text-vh-muted" : color(up))}>{result ? (result.percent > 0 ? "+" : "") + result.percent.toFixed(2) + "%" : "—"}</p>
                                 <p className={"mt-0.5 truncate text-[10px] " + (!result ? "text-vh-muted" : color(up))}>{result?.amount == null ? "—" : signedMoney(result.amount)}</p>
                              </div>
                           );
                        })}
                     </div>
                     <div className="mt-4 flex items-center justify-between border-t border-vh-border pt-3 text-[11px] text-vh-muted">
                        <span>Folio {fund.folioNumber || "—"}</span>
                        <span>NAV {fund.nav ? money(fund.nav) : "—"} · {fund.navDate || "—"}</span>
                     </div>
                     {editMode && (
                        <div className="mt-4 flex gap-2">
                           <button type="button" className="vh-chip flex flex-1 items-center justify-center gap-2" onClick={() => editSwitch ? onEdit?.(fund) : toast.warning("Enable edit mode in account settings.")}><Pencil size={14} /> Edit</button>
                           <button type="button" className="vh-chip flex flex-1 items-center justify-center gap-2 text-vh-red" onClick={() => editSwitch ? setFundToDelete(fund) : toast.warning("Enable edit mode in account settings.")}><Trash2 size={14} /> Delete</button>
                        </div>
                     )}
                  </article>
               );
            })}
         </div>
         {fundToDelete && <DeleteModal fund={fundToDelete} onCancel={() => setFundToDelete(null)} onConfirm={handleDelete} />}
      </>
   );
};
export default FundCard;
