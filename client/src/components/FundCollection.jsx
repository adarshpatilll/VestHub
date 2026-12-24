import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
   Plus,
   Search,
   SlidersHorizontal,
   X,
   ArrowUpDown,
   RefreshCw,
   Lock,
} from "lucide-react";
import { toast } from "sonner";
import FundCard from "../components/FundCard";
import EditModal from "../components/EditModal";
import Skeleton from "../components/Skeleton";
import Tooltip from "../components/Tooltip";
import { toTitleCase } from "../lib/toTitleCase";
import { searchFilter } from "../lib/searchFilter";
import { useFundsContext } from "../context/FundContext";
import { useEditMode } from "../context/EditModeContext";
import { useAuthContext } from "../context/AuthContext";
import SelectDropdown from "./SelectDropdown";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";

const money = (value) =>
   "₹" +
   new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
   }).format(Number(value) || 0);

const sortOptions = [
   { value: "value-desc", label: "Value: High to low" },
   { value: "returns-desc", label: "Returns: High to low" },
   { value: "pnl-desc", label: "P&L: High to low" },
   { value: "invested-desc", label: "Invested: High to low" },
   { value: "name-asc", label: "Name: A to Z" },
];

const FundCollection = ({ editMode = false }) => {
   const [activeCategory, setActiveCategory] = useState(null);
   const [query, setQuery] = useState("");
   const [sortBy, setSortBy] = useState("value-desc");
   const [selectedFund, setSelectedFund] = useState(null);
   const [refreshing, setRefreshing] = useState(false);
   const reduceMotion = usePrefersReducedMotion();
   const ease = [0.22, 1, 0.36, 1];
   const fadeUp = (delay = 0) =>
      reduceMotion
         ? {}
         : {
              initial: { opacity: 0, y: 12 },
              animate: { opacity: 1, y: 0 },
              transition: { duration: 0.26, delay, ease },
           };
   const { isEditMode: editSwitch } = useEditMode();
   const {
      funds,
      categories,
      loading,
      mutating,
      edit,
      schemesData,
      setIsFetchSchemesData,
      hasSharedSenders,
      refreshNav,
   } = useFundsContext();

   useEffect(() => {
      if (editMode && editSwitch) setIsFetchSchemesData(true);
   }, [editMode, editSwitch, setIsFetchSchemesData]);

   const { user } = useAuthContext();
   const specialUser =
      user?.email === import.meta.env.VITE_USER_EMAIL_FOR_DATA_MANIPULATION;

   const categoryFunds = activeCategory
      ? funds.filter((fund) => fund.category === activeCategory)
      : funds;

   const searchedFunds = query
      ? searchFilter(categoryFunds, query)
      : categoryFunds;

   const filteredFunds = useMemo(() => {
      const list = [...searchedFunds];
      switch (sortBy) {
         case "returns-desc":
            return list.sort(
               (a, b) => (Number(b.returns) || 0) - (Number(a.returns) || 0),
            );
         case "pnl-desc":
            return list.sort(
               (a, b) => (Number(b.pnl) || 0) - (Number(a.pnl) || 0),
            );
         case "invested-desc":
            return list.sort(
               (a, b) =>
                  (Number(b.investedAmount) || 0) -
                  (Number(a.investedAmount) || 0),
            );
         case "name-asc":
            return list.sort((a, b) =>
               (a.schemeName || "").localeCompare(b.schemeName || ""),
            );
         case "value-desc":
         default:
            return list.sort(
               (a, b) =>
                  (Number(b.currentAmount) || 0) -
                  (Number(a.currentAmount) || 0),
            );
      }
   }, [searchedFunds, sortBy]);

   const summary = useMemo(() => {
      return filteredFunds.reduce(
         (acc, fund) => {
            acc.invested += Number(fund.investedAmount) || 0;
            acc.current += Number(fund.currentAmount) || 0;
            acc.pnl += Number(fund.pnl) || 0;
            return acc;
         },
         { invested: 0, current: 0, pnl: 0 },
      );
   }, [filteredFunds]);

   const handleRefresh = async () => {
      if (refreshing || !funds.length) return;
      setRefreshing(true);
      try {
         const request = refreshNav();
         toast.promise(request, {
            loading: "Fetching latest NAVs...",
            success: "Portfolio NAVs updated",
            error: "Could not refresh NAVs",
         });
         await request.catch(() => {});
      } finally {
         setRefreshing(false);
      }
   };

   return (
      <div className="mx-auto max-w-7xl space-y-6">
         <motion.header
            {...fadeUp(0)}
            className="flex flex-wrap items-end justify-between gap-4"
         >
            <div>
               <p className="vh-label mb-2">PORTFOLIO / FUNDS</p>
               <h1 className="vh-heading">
                  {editMode ? "Manage funds" : "My funds"}
               </h1>
               <p className="vh-subtitle mt-2 text-sm">
                  {editMode
                     ? "Update your holdings and keep everything accurate."
                     : "Every holding, one clear view."}
               </p>
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-2">
               {/* Refresh button if funds are available */}
               {funds.length > 0 && (
                  <Tooltip label="Refresh latest NAVs" side="bottom">
                     <button
                        type="button"
                        onClick={handleRefresh}
                        disabled={refreshing || loading}
                        aria-label="Refresh latest NAVs"
                        className="vh-chip hover:border-brand/40 hover:text-light inline-flex items-center gap-1.5 text-sm transition-colors disabled:opacity-50"
                     >
                        <RefreshCw
                           size={14}
                           className={
                              refreshing ? "text-brand animate-spin" : ""
                           }
                        />
                        <span className="hidden sm:inline">
                           {refreshing ? "Syncing..." : "Sync NAV"}
                        </span>
                     </button>
                  </Tooltip>
               )}

               {/* Edit/View funds button toggle automatically based on editMode */}
               <Link
                  to={editMode ? "/funds/view-funds" : "/funds/edit-funds"}
                  className="vh-chip hover:text-light text-sm transition-colors"
               >
                  {editMode ? "View funds" : "Manage funds"}
               </Link>

               {/* Shared funds button */}
               {hasSharedSenders && (
                  <Link
                     to="/funds/shared-funds"
                     className="vh-chip hover:text-light text-sm transition-colors"
                  >
                     Shared funds
                  </Link>
               )}

               {/* Add fund button */}
               {/* <Link
                  to="/funds/add-fund"
                  className="vh-button inline-flex items-center gap-2 text-sm"
               >
                  <Plus size={17} /> Add fund
               </Link> */}
            </div>
         </motion.header>

         {/* Edit mode lock warning */}
         {editMode && !editSwitch && (
            <motion.div
               {...fadeUp(0.04)}
               className="border-brand/30 bg-brand/10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm"
            >
               <div className="text-light flex items-center gap-2.5">
                  <Lock size={16} className="text-brand shrink-0" />
                  <span>
                     Edit mode is currently locked. Enable it in Account
                     settings to edit or delete holdings.
                  </span>
               </div>
               <Link
                  to="/account"
                  className="text-brand shrink-0 font-semibold underline-offset-4 hover:underline"
               >
                  Open Account settings
               </Link>
            </motion.div>
         )}

         {/* Search and sort controls */}
         <motion.div {...fadeUp(0.06)} className="vh-panel space-y-4 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row">
               {/* Search input */}
               <div className="relative flex-1">
                  <Search
                     size={15}
                     className="text-vh-muted pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
                  />
                  <input
                     aria-label="Search funds"
                     value={query}
                     onChange={(event) => setQuery(event.target.value)}
                     placeholder="Search by scheme or folio"
                     className="vh-input h-12 w-full pr-10 pl-11 text-sm"
                  />
                  {query && (
                     <Tooltip
                        label="Clear search"
                        side="top"
                        className="absolute top-1/2 right-3 -translate-y-1/2"
                     >
                        <button
                           type="button"
                           onClick={() => setQuery("")}
                           aria-label="Clear search"
                           className="text-muted hover:bg-surface hover:text-light rounded-md p-1 transition-colors"
                        >
                           <X size={15} />
                        </button>
                     </Tooltip>
                  )}
               </div>

               {/* Sort dropdown */}
               <div className="sm:w-60">
                  <SelectDropdown
                     ariaLabel="Sort funds"
                     icon={ArrowUpDown}
                     options={sortOptions}
                     value={sortBy}
                     onChange={setSortBy}
                  />
               </div>
            </div>

            {/* Category filters */}
            <div className="flex items-center gap-2">
               <SlidersHorizontal
                  size={16}
                  className="text-vh-muted shrink-0"
               />
               <div className="hide-scrollbar flex gap-2 overflow-x-auto">
                  <button
                     type="button"
                     onClick={() => setActiveCategory(null)}
                     className={`${activeCategory === null ? "vh-chip-active" : "vh-chip"} flex items-center gap-1 leading-none transition-colors`}
                  >
                     All{" "}
                     <span className="text-sm border-b-2 opacity-60">
                        {funds.length}
                     </span>
                  </button>
                  {categories.map((category) => (
                     <button
                        type="button"
                        key={category.name}
                        onClick={() => setActiveCategory(category.name)}
                        className={`${
                           activeCategory === category.name
                              ? "vh-chip-active"
                              : "vh-chip"
                        } flex items-center gap-1 leading-none transition-colors`}
                     >
                        {toTitleCase(category.name)}{" "}
                        <span className="text-sm border-b-2 opacity-60">
                           {category.count}
                        </span>
                     </button>
                  ))}
               </div>
            </div>
         </motion.div>

         {loading ? (
            <div className="vh-fund-grid">
               {[1, 2, 3].map((n) => (
                  <Skeleton key={n} className="h-80 w-full rounded-2xl" />
               ))}
            </div>
         ) : filteredFunds.length ? (
            <motion.div {...fadeUp(0.1)} className="space-y-6">
               {/* Summary Cards only for non-special users */}
               {!specialUser && (
                  <div className="border-line bg-surface/60 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs sm:text-sm">
                     <p className="text-vh-muted">
                        Showing{" "}
                        <span className="text-light font-semibold">
                           {filteredFunds.length}
                        </span>{" "}
                        {filteredFunds.length === 1 ? "fund" : "funds"}
                     </p>
                     <div className="flex flex-wrap items-center gap-x-5 gap-y-1 tabular-nums">
                        <span className="text-muted">
                           Invested:{" "}
                           <strong className="text-light font-semibold">
                              {money(summary.invested)}
                           </strong>
                        </span>
                        <span className="text-muted">
                           Current:{" "}
                           <strong className="text-light font-semibold">
                              {money(summary.current)}
                           </strong>
                        </span>
                        <span className="text-muted">
                           P&L:{" "}
                           <strong
                              className={
                                 summary.pnl >= 0
                                    ? "vh-profit font-semibold"
                                    : "vh-loss font-semibold"
                              }
                           >
                              {summary.pnl >= 0 ? "+" : "−"}
                              {money(Math.abs(summary.pnl)).replace("₹", "₹")}
                           </strong>
                        </span>
                     </div>
                  </div>
               )}

               {/* Fund Cards */}
               <FundCard
                  filteredFunds={filteredFunds}
                  editMode={editMode}
                  editSwitch={editSwitch}
                  setActiveCategory={setActiveCategory}
                  onEdit={setSelectedFund}
               />
            </motion.div>
         ) : (
            <div className="vh-panel py-16 text-center">
               <p className="text-vh-text text-lg font-semibold">
                  {query ? "No matching funds" : "No funds here yet"}
               </p>
               <p className="text-vh-muted mt-2 text-sm">
                  {query
                     ? "Try another search term or category."
                     : "Add a fund to start tracking it."}
               </p>
               {query ? (
                  <button
                     type="button"
                     onClick={() => {
                        setQuery("");
                        setActiveCategory(null);
                     }}
                     className="vh-chip hover:text-light mt-5 inline-flex items-center gap-2 text-sm"
                  >
                     Clear filters
                  </button>
               ) : (
                  <Link
                     to="/funds/add-fund"
                     className="vh-button mt-6 inline-flex items-center gap-2"
                  >
                     <Plus size={16} /> Add fund
                  </Link>
               )}
            </div>
         )}

         {editMode && editSwitch && selectedFund && (
            <EditModal
               fund={selectedFund}
               schemes={schemesData}
               onClose={() => setSelectedFund(null)}
               setActiveCategory={setActiveCategory}
               edit={edit}
               categories={categories}
               loading={mutating}
            />
         )}
      </div>
   );
};

export default FundCollection;
