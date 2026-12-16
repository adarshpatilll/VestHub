import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Search, Wallet } from "lucide-react";
import FundCard from "../components/FundCard";
import CircularLoader from "../components/CircularLoader";
import SmartViewWindow from "../components/SmartView";
import { toTitleCase } from "../lib/toTitleCase";
import { searchFilter } from "../lib/searchFilter";
import { getSharedFundsBySenderId } from "../firebase/data";
import { attachPeriodNavHistory } from "../lib/periodReturns";

const savedSender = () => {
   try {
      const value = JSON.parse(localStorage.getItem("senderId") || "null");
      return value ? { id: atob(value.senderId), email: atob(value.senderEmail) } : {};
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

   useEffect(() => {
      let cancelled = false;
      const load = async () => {
         setLoading(true);
         if (!senderId) { setLoading(false); return; }
         try {
            const fetched = await getSharedFundsBySenderId(senderId);
            const withHistory = await attachPeriodNavHistory(fetched);
            if (!cancelled) setFunds(withHistory);
         } catch (error) {
            console.error("Error loading shared funds:", error);
         } finally {
            if (!cancelled) setLoading(false);
         }
      };
      load();
      return () => { cancelled = true; };
   }, [senderId]);

   const counts = funds.reduce((map, fund) => {
      map.set(fund.category, (map.get(fund.category) || 0) + 1);
      return map;
   }, new Map());
   const categoryFunds = activeCategory ? funds.filter((fund) => fund.category === activeCategory) : funds;
   const filteredFunds = query ? searchFilter(categoryFunds, query) : categoryFunds;

   return (
      <div className="mx-auto max-w-7xl space-y-6">
         <header className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="vh-label mb-2">SHARED PORTFOLIO</p><h1 className="vh-heading">Shared funds</h1><p className="vh-subtitle mt-2">{senderEmail || "Funds shared with you"}</p></div>
            <Link to="/funds/shared-funds" className="vh-chip">All senders</Link>
         </header>
         <div className="vh-panel space-y-4 p-4 sm:p-5">
            <div className="relative"><Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-vh-muted" /><input aria-label="Search shared funds" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search shared funds" className="vh-input pl-11" /></div>
            <div className="hide-scrollbar flex gap-2 overflow-x-auto">
               <button onClick={() => setActiveCategory(null)} className={activeCategory === null ? "vh-chip-active" : "vh-chip"}>All {funds.length}</button>
               {[...counts].map(([name, count]) => <button key={name} onClick={() => setActiveCategory(name)} className={activeCategory === name ? "vh-chip-active" : "vh-chip"}>{toTitleCase(name)} {count}</button>)}
            </div>
         </div>
         {loading ? <CircularLoader label="Loading shared funds..." /> : filteredFunds.length ? <FundCard filteredFunds={filteredFunds} /> : (
            <div className="vh-panel py-16 text-center"><p className="text-lg font-semibold">{senderId ? "No shared funds found" : "Choose a sender"}</p><p className="mt-2 text-sm text-vh-muted">{senderId ? "Try another search or category." : "Open a shared portfolio from the senders list."}</p></div>
         )}
         {!!funds.length && <button onClick={() => setShowSmartView(true)} className="vh-button fixed bottom-24 right-5 z-30 shadow-lg md:bottom-6" aria-label="Open smart view"><Wallet size={18} /> Smart view</button>}
         {showSmartView && <SmartViewWindow funds={funds} senderEmail={senderEmail} onClose={() => setShowSmartView(false)} />}
      </div>
   );
};
export default SharedFunds;
