import { Link } from "react-router-dom";
import { ArrowUpRight, CirclePlus, WalletCards, TrendingUp, Layers3, ChevronRight } from "lucide-react";
import { useFundsContext } from "../context/FundContext";
import { useAuthContext } from "../context/AuthContext";

import { formatSchemeName } from "../lib/formatSchemeName";
import Skeleton from "../components/Skeleton";

const money = (value) => "₹ " + new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value) || 0);

const Home = () => {
   const { funds = [], loading } = useFundsContext();
   const { user } = useAuthContext();
   const specialUser = user?.email === import.meta.env.VITE_USER_EMAIL_FOR_DATA_MANIPULATION;
   const totals = funds.reduce((result, fund) => {
      result.invested += Number(fund.investedAmount) || 0;
      if (!specialUser || fund.category !== "el & insurance (2022)") {
         result.current += Number(fund.currentAmount) || 0;
      }
      return result;
   }, { invested: 0, current: 0 });
   const pnl = totals.current - totals.invested;
   const returns = totals.invested > 0 ? pnl / totals.invested * 100 : 0;
   const categories = Object.entries(funds.reduce((acc, fund) => {
      if (specialUser && fund.category === "el & insurance (2022)") return acc;
      const name = fund.category || "Other";
      acc[name] = (acc[name] || 0) + (Number(fund.currentAmount) || 0);
      return acc;
   }, {})).sort((a, b) => b[1] - a[1]).slice(0, 4);
   const topFunds = [...funds].sort((a, b) => (Number(b.currentAmount) || 0) - (Number(a.currentAmount) || 0)).slice(0, 3);
   const stats = [
      { label: "Invested", value: money(totals.invested), icon: WalletCards },
      { label: "Profit / loss", value: (pnl >= 0 ? "+" : "−") + money(Math.abs(pnl)), icon: TrendingUp, tone: pnl >= 0 ? "vh-profit" : "vh-loss" },
      { label: "Funds tracked", value: funds.length + " schemes", icon: Layers3 },
   ];
   const colors = ["#f2bf62", "#63d7a0", "#7b9ef2", "#c99be9"];

   return (
      <div className="space-y-7">
         <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
               <p className="vh-label mb-2">Portfolio overview</p>
               <h1 className="vh-heading text-2xl sm:text-3xl">Your portfolio, at a glance</h1>
               <p className="vh-subtitle mt-1 text-sm">Track every investment with clarity.</p>
            </div>
            <Link to="/funds/add-fund" className="vh-button hidden px-4 py-3 text-sm sm:inline-flex"><CirclePlus size={17} /> Add fund</Link>
         </div>

         <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(270px,1fr)]">
            <section className="vh-panel relative overflow-hidden p-6 sm:p-8">
               <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand/7 blur-3xl" />
               <p className="vh-label">Current portfolio value</p>
               <div className="mt-4">
                  {loading ? <Skeleton className="h-12 w-64 rounded-lg" /> : <p className="vh-heading break-words text-3xl sm:text-5xl">{money(totals.current)}</p>}
               </div>
               <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
                  <span className={"rounded-xl px-3 py-2 font-semibold " + (pnl >= 0 ? "bg-emerald-400/12 text-emerald-300" : "bg-rose-400/12 text-rose-300")}>{pnl >= 0 ? "+" : "−"}{money(Math.abs(pnl))}</span>
                  <span className={pnl >= 0 ? "vh-profit" : "vh-loss"}>{returns >= 0 ? "+" : ""}{returns.toFixed(2)}% overall return</span>
               </div>
               <p className="mt-7 text-xs text-muted">Based on the latest available NAV for each fund</p>
            </section>

            <section className="vh-panel p-6">
               <h2 className="text-lg font-semibold">Allocation</h2>
               <p className="mt-1 text-xs text-muted">By current value</p>
               <div className="mt-6 space-y-4">
                  {categories.length ? categories.map(([name, value], index) => {
                     const share = totals.current > 0 ? value / totals.current * 100 : 0;
                     return <div key={name}>
                        <div className="mb-2 flex justify-between gap-2 text-xs"><span className="truncate capitalize text-muted">{name}</span><span>{share.toFixed(0)}%</span></div>
                        <div className="h-2 overflow-hidden rounded-full bg-surface-raised"><div className="h-full rounded-full" style={{ width: Math.min(100, share) + "%", backgroundColor: colors[index] }} /></div>
                     </div>;
                  }) : <p className="text-sm text-muted">Add a fund to see your allocation.</p>}
               </div>
            </section>
         </div>

         <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {stats.map(({ label, value, icon: Icon, tone }) => <div key={label} className="vh-panel flex min-h-28 flex-col justify-between p-5">
               <div className="flex items-center justify-between"><p className="text-xs text-muted">{label}</p><Icon size={18} className="text-muted" /></div>
               {loading ? <Skeleton className="h-7 w-40 rounded" /> : <p className={"mt-3 break-words text-xl font-bold " + (tone || "")}>{value}</p>}
            </div>)}
         </div>

         <section>
            <div className="mb-4 flex items-end justify-between">
               <div><h2 className="vh-heading text-xl">Your funds</h2><p className="mt-1 text-xs text-muted">Recent performance across your holdings</p></div>
               <Link to="/funds/view-funds" className="flex items-center gap-1 text-xs font-medium text-brand hover:text-amber-200">View all <ChevronRight size={15} /></Link>
            </div>
            {topFunds.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{topFunds.map((fund) => {
               const gain = Number(fund.pnl) || 0;
               return <Link to="/funds/view-funds" key={fund.id} className="vh-panel group p-5 transition-colors hover:border-brand/50">
                  <div className="flex items-start justify-between gap-3"><h3 className="line-clamp-2 min-h-10 text-sm font-semibold">{formatSchemeName(fund.schemeName)}</h3><ArrowUpRight size={17} className="shrink-0 text-muted group-hover:text-brand" /></div>
                  <p className="vh-label mt-4">Current value</p><p className="mt-1 text-xl font-bold">{money(fund.currentAmount)}</p>
                  <div className="mt-4 flex justify-between border-t border-line pt-3 text-xs"><span className="text-muted">Invested {money(fund.investedAmount)}</span><span className={gain >= 0 ? "vh-profit" : "vh-loss"}>{gain >= 0 ? "+" : "−"}{money(Math.abs(gain))}</span></div>
               </Link>;
            })}</div> : <div className="vh-panel flex flex-col items-center gap-3 px-5 py-10 text-center"><p className="text-sm text-muted">Your portfolio is ready for its first fund.</p><Link to="/funds/add-fund" className="vh-button px-4 py-2.5 text-sm">Add your first fund</Link></div>}
         </section>
      </div>
   );
};
export default Home;
