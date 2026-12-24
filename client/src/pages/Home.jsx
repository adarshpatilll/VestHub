import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { motion } from "framer-motion";
import {
   WalletCards,
   TrendingUp,
   Layers3,
   ChevronRight,
   Eye,
   EyeOff,
   Sparkles,
} from "lucide-react";
import { useFundsContext } from "../context/FundContext";
import { useAuthContext } from "../context/AuthContext";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";

import FundCard from "../components/FundCard";
import PortfolioAiModal from "../components/PortfolioAiModal";
import SpoilerValue from "../components/SpoilerValue";
import Tooltip from "../components/Tooltip";
import { getAllocation } from "../lib/allocation";
import { getPeriodPerformance } from "../lib/periodReturns";
import Skeleton from "../components/Skeleton";

const money = (value) =>
   "₹ " +
   new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
   }).format(Number(value) || 0);

const HIDE_VALUES_STORAGE_KEY = "vh_hide_dashboard_values";

const Home = () => {
   const {
      funds = [],
      loading,
      periodHistoryLoading = false,
   } = useFundsContext();
   const { user } = useAuthContext();
   const reduceMotion = usePrefersReducedMotion();
   const ease = [0.22, 1, 0.36, 1];
   const fadeUp = (delay = 0) =>
      reduceMotion
         ? {}
         : {
              initial: { opacity: 0, y: 12 },
              animate: { opacity: 1, y: 0 },
              transition: { duration: 0.28, delay, ease },
           };
   const [hideValues, setHideValues] = useState(() => {
      try {
         return window.localStorage.getItem(HIDE_VALUES_STORAGE_KEY) === "true";
      } catch {
         return false;
      }
   });
   const { openPortfolioChat } = useOutletContext() || {};
   const [aiModalOpen, setAiModalOpen] = useState(false);

   const toggleHideValues = () => {
      setHideValues((prev) => {
         const next = !prev;
         try {
            window.localStorage.setItem(HIDE_VALUES_STORAGE_KEY, String(next));
         } catch {
            // Ignore storage errors
         }
         return next;
      });
   };

   const specialUser =
      user?.email === import.meta.env.VITE_USER_EMAIL_FOR_DATA_MANIPULATION;

   const totals = funds.reduce(
      (result, fund) => {
         result.invested += Number(fund.investedAmount) || 0;
         if (!specialUser || fund.category !== "el & insurance (2022)") {
            result.current += Number(fund.currentAmount) || 0;
         }
         return result;
      },
      { invested: 0, current: 0 },
   );
   const pnl = totals.current - totals.invested;
   const returns = totals.invested > 0 ? (pnl / totals.invested) * 100 : 0;

   // Aggregate 1-day change across eligible funds with available history
   const dayStats = funds.reduce(
      (acc, fund) => {
         const hasValidCode = /^\d+$/.test(String(fund?.amfiCode ?? "").trim());
         const hasValidNav = Number(fund?.nav) > 0 && Boolean(fund?.navDate);
         if (hasValidCode && hasValidNav) {
            acc.eligibleCount += 1;
         }

         const perf = getPeriodPerformance(fund, "1D");
         if (perf && Number.isFinite(perf.amount)) {
            acc.amount += perf.amount;
            acc.loadedCount += 1;
         }
         return acc;
      },
      { amount: 0, eligibleCount: 0, loadedCount: 0 },
   );
   const hasDayData = dayStats.loadedCount > 0;
   const isPartialDayData =
      hasDayData && dayStats.loadedCount < dayStats.eligibleCount;

   const categories = getAllocation(funds);

   const topFunds = [...funds]
      .sort(
         (a, b) =>
            (Number(b.currentAmount) || 0) - (Number(a.currentAmount) || 0),
      )
      .slice(0, 3);

   const stats = [
      {
         label: "Invested",
         value: money(totals.invested),
         icon: WalletCards,
         maskable: true,
      },
      {
         label: "Profit / loss",
         value: (pnl >= 0 ? "+" : "-") + money(Math.abs(pnl)),
         icon: TrendingUp,
         tone: pnl >= 0 ? "vh-profit" : "vh-loss",
         maskable: true,
      },
      {
         label: "Funds tracked",
         value: funds.length + (funds.length === 1 ? " scheme" : " schemes"),
         icon: Layers3,
         maskable: false,
      },
   ];

   const colors = [
      "var(--vh-chart-1)",
      "var(--vh-chart-2)",
      "var(--vh-chart-3)",
      "var(--vh-chart-4)",
      "var(--vh-chart-5)",
      "var(--vh-chart-6)",
   ];

   return (
      <div className="space-y-7">
         {/* Header */}
         <motion.div
            {...fadeUp(0)}
            className="flex flex-wrap items-start justify-between gap-4"
         >
            {/* Hero Details */}
            <div>
               <p className="vh-label mb-2">Portfolio overview</p>
               <h1 className="vh-heading text-2xl sm:text-3xl">
                  Your portfolio, at a glance
               </h1>
               <p className="vh-subtitle mt-1 text-sm">
                  Track every investment with clarity.
               </p>
            </div>

            {!loading && funds.length > 0 && (
               <button
                  type="button"
                  onClick={() => setAiModalOpen(true)}
                  className="vh-chip border-brand/35 bg-brand/10 text-brand hover:bg-brand/18 inline-flex items-center gap-2 self-start px-3.5 py-2 text-xs font-semibold transition-colors sm:self-auto sm:text-sm"
               >
                  <Sparkles size={15} />
                  <span>AI Insights</span>
               </button>
            )}

            {/* Refresh Button */}
            {/* <div className="flex items-center gap-2.5">
               {funds.length > 0 && (
                  <button
                     type="button"
                     onClick={handleRefresh}
                     disabled={refreshing || loading}
                     className="vh-chip hover:border-brand/40 hover:text-light inline-flex items-center gap-2 px-3.5 py-2.5 text-sm transition-colors disabled:opacity-50"
                     title="Refresh latest NAVs"
                  >
                     <RefreshCw
                        size={15}
                        className={refreshing ? "text-brand animate-spin" : ""}
                     />
                     <span className="hidden sm:inline">
                        {refreshing ? "Syncing..." : "Sync NAV"}
                     </span>
                  </button>
               )}
               <Link
                  to="/funds/add-fund"
                  className="vh-button hidden px-4 py-2.5 text-sm sm:inline-flex"
               >
                  <CirclePlus size={17} /> Add fund
               </Link>
            </div> */}
         </motion.div>

         {/* Portfolio Stats */}
         <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(270px,1fr)]">
            {/* Current Portfolio Value */}
            <motion.section
               {...fadeUp(0.05)}
               className="vh-panel relative flex flex-col justify-between overflow-hidden p-6 sm:p-8"
            >
               {/* Background shape */}
               {/* <div className="bg-brand/8 pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full blur-3xl" /> */}

               {/* Portfolio value summary */}
               <div>
                  <div className="flex items-center justify-between gap-3">
                     <p className="vh-label">Current portfolio value</p>
                     <Tooltip
                        label={hideValues ? "Show values" : "Hide values"}
                        side="bottom"
                     >
                        <button
                           type="button"
                           onClick={toggleHideValues}
                           aria-label={
                              hideValues
                                 ? "Show portfolio values"
                                 : "Hide portfolio values"
                           }
                           aria-pressed={hideValues}
                           className="border-line bg-surface-raised/80 text-muted hover:border-brand/40 hover:text-light grid size-8 shrink-0 place-items-center rounded-xl border transition-colors"
                        >
                           {hideValues ? (
                              <EyeOff size={16} />
                           ) : (
                              <Eye size={16} />
                           )}
                        </button>
                     </Tooltip>
                  </div>
                  <div className="mt-4">
                     {loading ? (
                        <Skeleton className="h-12 w-64 rounded-lg" />
                     ) : (
                        <p className="vh-heading text-3xl break-words tabular-nums sm:text-5xl">
                           <SpoilerValue hidden={hideValues}>
                              {money(totals.current)}
                           </SpoilerValue>
                        </p>
                     )}
                  </div>
                  <div className="mt-5 flex flex-wrap items-center gap-2.5 text-sm">
                     <span
                        className={
                           "rounded-xl px-3 py-1.5 font-semibold tabular-nums " +
                           (pnl >= 0
                              ? "bg-positive/12 text-positive"
                              : "bg-negative/12 text-negative")
                        }
                     >
                        <SpoilerValue hidden={hideValues}>
                           {pnl >= 0 ? "+" : "-"}
                           {money(Math.abs(pnl))}
                        </SpoilerValue>
                     </span>
                     <span
                        className={
                           "font-medium tabular-nums " +
                           (pnl >= 0 ? "vh-profit" : "vh-loss")
                        }
                     >
                        {returns >= 0 ? "+" : ""}
                        {returns.toFixed(2)}% overall
                     </span>

                     {/* Day Stats */}
                     {!loading && periodHistoryLoading && funds.length > 0 && (
                        <span className="border-line bg-surface-raised/80 text-muted rounded-xl border px-3 py-1.5 text-xs tabular-nums">
                           1D: Loading...
                        </span>
                     )}
                     {!loading && !periodHistoryLoading && hasDayData && (
                        <span className="border-line bg-surface-raised/80 text-muted rounded-xl border px-3 py-1.5 text-xs tabular-nums">
                           {isPartialDayData
                              ? `1D (partial: ${dayStats.loadedCount}/${dayStats.eligibleCount}): `
                              : "1D: "}
                           <span
                              className={
                                 dayStats.amount >= 0
                                    ? "vh-profit font-semibold"
                                    : "vh-loss font-semibold"
                              }
                           >
                              <SpoilerValue hidden={hideValues}>
                                 {dayStats.amount >= 0 ? "+" : "-"}
                                 {money(Math.abs(dayStats.amount))}
                              </SpoilerValue>
                           </span>
                        </span>
                     )}
                  </div>
               </div>
               <p className="text-muted mt-7 text-xs">
                  Based on the latest available NAV for each fund
               </p>
            </motion.section>

            {/* Allocation */}
            <motion.section {...fadeUp(0.1)} className="vh-panel p-6">
               <h2 className="text-lg font-semibold">Allocation</h2>
               <p className="text-muted mt-1 text-xs">
                  All categories · by current value
               </p>
               {categories.length > 0 && (
                  <div className="bg-surface-raised mt-4 flex h-2.5 w-full overflow-hidden rounded-full">
                     {categories.map(({ name, share }, index) => (
                        <div
                           key={name}
                           title={`${name}: ${share.toFixed(1)}%`}
                           style={{
                              width: `${Math.max(0, share)}%`,
                              backgroundColor: colors[index % colors.length],
                           }}
                           className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                        />
                     ))}
                  </div>
               )}
               <div className="mt-5 space-y-4">
                  {categories.length ? (
                     categories.map(({ name, value, share }, index) => {
                        return (
                           <div key={name}>
                              <div className="mb-1.5 flex justify-between gap-2 text-xs">
                                 <span className="text-light flex min-w-0 items-center gap-2 break-words capitalize">
                                    <span
                                       className="h-2 w-2 shrink-0 rounded-full"
                                       style={{
                                          backgroundColor:
                                             colors[index % colors.length],
                                       }}
                                    />
                                    {name}
                                 </span>
                                 <span className="shrink-0 font-medium tabular-nums">
                                    {share.toFixed(1)}%
                                 </span>
                              </div>
                              <p className="text-muted mb-2 pl-4 text-xs tabular-nums">
                                 <SpoilerValue hidden={hideValues}>
                                    {money(value)}
                                 </SpoilerValue>
                              </p>
                              <div className="bg-surface-raised h-1.5 overflow-hidden rounded-full">
                                 <motion.div
                                    initial={
                                       reduceMotion ? false : { scaleX: 0 }
                                    }
                                    animate={{ scaleX: 1 }}
                                    transition={{
                                       duration: reduceMotion ? 0 : 0.45,
                                       delay: reduceMotion
                                          ? 0
                                          : 0.12 + index * 0.04,
                                       ease,
                                    }}
                                    className="h-full origin-left rounded-full"
                                    style={{
                                       width: Math.min(100, share) + "%",
                                       backgroundColor:
                                          colors[index % colors.length],
                                    }}
                                 />
                              </div>
                           </div>
                        );
                     })
                  ) : (
                     <p className="text-muted text-sm">
                        Add a fund to see your allocation.
                     </p>
                  )}
               </div>
            </motion.section>
         </div>

         <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {stats.map(({ label, value, icon: Icon, tone, maskable }, idx) => (
               <motion.div
                  key={label}
                  {...fadeUp(0.14 + idx * 0.04)}
                  whileHover={reduceMotion ? undefined : { y: -2 }}
                  className="vh-panel hover:border-line/80 flex min-h-28 flex-col justify-between p-5 transition-colors"
               >
                  <div className="flex items-center justify-between">
                     <p className="text-muted text-xs">{label}</p>
                     <Icon size={18} className="text-muted" />
                  </div>
                  {loading ? (
                     <Skeleton className="h-7 w-40 rounded" />
                  ) : (
                     <p
                        className={
                           "mt-3 text-xl font-bold break-words tabular-nums " +
                           (tone || "")
                        }
                     >
                        {maskable ? (
                           <SpoilerValue hidden={hideValues}>
                              {value}
                           </SpoilerValue>
                        ) : (
                           value
                        )}
                     </p>
                  )}
               </motion.div>
            ))}
         </div>

         <motion.section {...fadeUp(0.22)}>
            <div className="mb-4 flex items-center justify-between">
               <div>
                  <h2 className="vh-heading text-xl">Your funds</h2>
                  <p className="text-muted mt-1 text-xs">
                     Your largest holdings by current value
                  </p>
               </div>
               <Link
                  to="/funds/view-funds"
                  className="text-brand flex items-center gap-1 text-xs leading-none font-medium transition-colors hover:underline"
               >
                  View all
                  <ChevronRight size={15} />
               </Link>
            </div>

            {/* Top 3 Funds only visible when values are not hidden */}
            {loading ? (
               <Skeleton className="h-64 w-full rounded-2xl" />
            ) : topFunds.length ? (
               hideValues ? (
                  <div className="vh-panel flex flex-col items-center gap-3 px-5 py-10 text-center">
                     <p className="text-muted text-sm">
                        Your top funds are hidden.
                     </p>
                  </div>
               ) : (
                  <FundCard filteredFunds={topFunds} />
               )
            ) : (
               <div className="vh-panel flex flex-col items-center gap-3 px-5 py-10 text-center">
                  <p className="text-muted text-sm">
                     Your portfolio is ready for its first fund.
                  </p>
                  <Link to="/funds/add-fund" className="vh-button text-sm">
                     Add your first fund
                  </Link>
               </div>
            )}
         </motion.section>

         <PortfolioAiModal
            open={aiModalOpen}
            onClose={() => setAiModalOpen(false)}
            onAskFollowUp={
               openPortfolioChat
                  ? (lang) => {
                       setAiModalOpen(false);
                       openPortfolioChat({ language: lang });
                    }
                  : undefined
            }
            funds={funds}
            totals={totals}
         />
      </div>
   );
};
export default Home;
