import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Search, Wand2 } from "lucide-react";
import FundCard from "../components/FundCard";
import Skeleton from "../components/Skeleton";
import SmartViewWindow from "../components/SmartView";
import { toTitleCase } from "../lib/toTitleCase";
import { searchFilter } from "../lib/searchFilter";
import { getSharedFundsBySenderId } from "../firebase/data";
import { attachPeriodNavHistory } from "../lib/periodReturns";
import { motion } from "framer-motion";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";

const savedSender = () => {
   try {
      const value = JSON.parse(localStorage.getItem("senderId") || "null");
      return value
         ? { id: atob(value.senderId), email: atob(value.senderEmail) }
         : {};
   } catch {
      return {};
   }
};

const SharedFunds = () => {
   const { state } = useLocation();
   const backup = savedSender();
   const senderId = state?.senderId || backup.id;
   const senderEmail = state?.senderEmail || backup.email;
   const [funds, setFunds] = useState([]);
   const [loading, setLoading] = useState(true);
   const [activeCategory, setActiveCategory] = useState(null);
   const [query, setQuery] = useState("");
   const [showSmartView, setShowSmartView] = useState(false);

   const reduceMotion = usePrefersReducedMotion();

   useEffect(() => {
      let cancelled = false;
      const load = async () => {
         setLoading(true);
         if (!senderId) {
            setLoading(false);
            return;
         }
         try {
            const fetched = await getSharedFundsBySenderId(senderId);
            if (!cancelled) {
               setFunds(fetched);
               setLoading(false);
            }
            const withHistory = await attachPeriodNavHistory(fetched);
            if (!cancelled) setFunds(withHistory);
         } catch (error) {
            console.error("Error loading shared funds:", error);
         } finally {
            if (!cancelled) setLoading(false);
         }
      };
      load();
      return () => {
         cancelled = true;
      };
   }, [senderId]);

   const counts = funds.reduce((map, fund) => {
      map.set(fund.category, (map.get(fund.category) || 0) + 1);
      return map;
   }, new Map());
   const categoryFunds = activeCategory
      ? funds.filter((fund) => fund.category === activeCategory)
      : funds;
   const filteredFunds = query
      ? searchFilter(categoryFunds, query)
      : categoryFunds;

   return (
      <div className="mx-auto max-w-7xl space-y-6">
         <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
               <p className="vh-label mb-2">SHARED PORTFOLIO</p>
               <h1 className="vh-heading">Shared funds</h1>
               <p className="vh-subtitle mt-2">
                  {senderEmail || "Funds shared with you"}
               </p>
            </div>
            <Link to="/funds/shared-funds" className="vh-chip">
               All senders
            </Link>
         </header>

         <div className="vh-panel space-y-4 p-4 sm:p-5">
            <div className="relative">
               <Search
                  size={18}
                  className="text-vh-muted absolute top-1/2 left-3.5 -translate-y-1/2"
               />
               <input
                  aria-label="Search shared funds"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search shared funds"
                  className="vh-input pl-11"
               />
            </div>

            <div className="hide-scrollbar flex gap-2 overflow-x-auto">
               <button
                  onClick={() => setActiveCategory(null)}
                  className={`${activeCategory === null ? "vh-chip-active" : "vh-chip"} flex items-center gap-1 leading-none transition-colors`}
               >
                  All{" "}
                  <span className="border-b-2 text-sm opacity-60">
                     {funds.length}
                  </span>
               </button>

               {[...counts].map(([name, count]) => (
                  <button
                     key={name}
                     onClick={() => setActiveCategory(name)}
                     className={`${
                        activeCategory === name ? "vh-chip-active" : "vh-chip"
                     } flex items-center gap-1 leading-none transition-colors`}
                  >
                     {toTitleCase(name)}{" "}
                     <span className="border-b-2 text-sm opacity-60">
                        {count}
                     </span>
                  </button>
               ))}
            </div>
         </div>

         {loading ? (
            <div className="vh-fund-grid">
               {[1, 2, 3].map((n) => (
                  <Skeleton key={n} className="h-80 w-full rounded-2xl" />
               ))}
            </div>
         ) : filteredFunds.length ? (
            <FundCard filteredFunds={filteredFunds} />
         ) : (
            <div className="vh-panel py-16 text-center">
               <p className="text-lg font-semibold">
                  {senderId ? "No shared funds found" : "Choose a sender"}
               </p>
               <p className="text-vh-muted mt-2 text-sm">
                  {senderId
                     ? "Try another search or category."
                     : "Open a shared portfolio from the senders list."}
               </p>
            </div>
         )}

         {!!funds.length && (
            <motion.button
               type="button"
               onClick={() => setShowSmartView(true)}
               aria-label="Open Smart View"
               initial={
                  reduceMotion ? false : { opacity: 0, y: 12, scale: 0.92 }
               }
               animate={{ opacity: 1, y: 0, scale: 1 }}
               whileHover={reduceMotion ? undefined : { y: -3, scale: 1.04 }}
               whileTap={reduceMotion ? undefined : { scale: 0.95 }}
               transition={
                  reduceMotion
                     ? { duration: 0 }
                     : { type: "spring", stiffness: 420, damping: 28 }
               }
               className="group from-action to-action-hover text-on-action focus-visible:outline-brand fixed right-5 bottom-24 z-30 inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-full border border-white/30 bg-linear-to-br p-2 shadow-lg shadow-black/20 focus-visible:outline-2 focus-visible:outline-offset-4 md:bottom-6 md:pr-4"
            >
               <span className="grid size-8 place-items-center rounded-full bg-black/8">
                  <Wand2
                     size={17}
                     aria-hidden="true"
                     className="motion-safe:transition-transform motion-safe:group-hover:-rotate-12"
                  />
               </span>

               <span className="hidden text-sm font-semibold md:inline">
                  Smart View
               </span>
            </motion.button>
         )}

         {showSmartView && (
            <SmartViewWindow
               funds={funds}
               senderEmail={senderEmail}
               onClose={() => setShowSmartView(false)}
            />
         )}
      </div>
   );
};
export default SharedFunds;
