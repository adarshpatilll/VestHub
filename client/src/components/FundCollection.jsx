import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, SlidersHorizontal } from "lucide-react";
import FundCard from "../components/FundCard";
import EditModal from "../components/EditModal";
import CircularLoader from "../components/CircularLoader";
import { toTitleCase } from "../lib/toTitleCase";
import { searchFilter } from "../lib/searchFilter";
import { useFundsContext } from "../context/FundContext";
import { useEditMode } from "../context/EditModeContext";

const FundCollection = ({ editMode = false }) => {
   const [activeCategory, setActiveCategory] = useState(null);
   const [query, setQuery] = useState("");
   const [selectedFund, setSelectedFund] = useState(null);
   const { funds, categories, loading, edit, error, schemesData } = useFundsContext();
   const { isEditMode: editSwitch } = useEditMode();

   const categoryFunds = activeCategory
      ? funds.filter((fund) => fund.category === activeCategory)
      : funds;
   const filteredFunds = query ? searchFilter(categoryFunds, query) : categoryFunds;

   return (
      <div className="mx-auto max-w-7xl space-y-6">
         <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
               <p className="vh-label mb-2">PORTFOLIO / FUNDS</p>
               <h1 className="vh-heading">{editMode ? "Manage funds" : "My funds"}</h1>
               <p className="vh-subtitle mt-2">{editMode ? "Update your holdings and keep everything accurate." : "Every holding, one clear view."}</p>
            </div>
            <div className="flex flex-wrap gap-2"><Link to={editMode ? "/funds/view-funds" : "/funds/edit-funds"} className="vh-chip">{editMode ? "View funds" : "Manage funds"}</Link><Link to="/funds/shared-funds" className="vh-chip">Shared funds</Link><Link to="/funds/add-fund" className="vh-button inline-flex items-center gap-2"><Plus size={17} /> Add fund</Link></div>
         </header>

         <div className="vh-panel space-y-4 p-4 sm:p-5">
            <div className="relative">
               <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-vh-muted" />
               <input
                  aria-label="Search funds"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by scheme or folio"
                  className="vh-input w-full pl-11"
               />
            </div>
            <div className="flex items-center gap-2">
               <SlidersHorizontal size={16} className="shrink-0 text-vh-muted" />
               <div className="hide-scrollbar flex gap-2 overflow-x-auto">
                  <button type="button" onClick={() => setActiveCategory(null)} className={activeCategory === null ? "vh-chip-active" : "vh-chip"}>All <span className="opacity-60">{funds.length}</span></button>
                  {categories.map((category) => (
                     <button type="button" key={category.name} onClick={() => setActiveCategory(category.name)} className={activeCategory === category.name ? "vh-chip-active" : "vh-chip"}>
                        {toTitleCase(category.name)} <span className="opacity-60">{category.count}</span>
                     </button>
                  ))}
               </div>
            </div>
         </div>

         {loading ? <CircularLoader label="Loading funds..." /> : filteredFunds.length ? (
            <>
               <p className="text-sm text-vh-muted">Showing {filteredFunds.length} {filteredFunds.length === 1 ? "fund" : "funds"}</p>
               <FundCard filteredFunds={filteredFunds} editMode={editMode} editSwitch={editSwitch} setActiveCategory={setActiveCategory} onEdit={setSelectedFund} />
            </>
         ) : (
            <div className="vh-panel py-16 text-center">
               <p className="text-lg font-semibold text-vh-text">{query ? "No matching funds" : "No funds here yet"}</p>
               <p className="mt-2 text-sm text-vh-muted">{query ? "Try another search term or category." : "Add a fund to start tracking it."}</p>
               {!query && <Link to="/funds/add-fund" className="vh-button mt-6 inline-flex items-center gap-2"><Plus size={16} /> Add fund</Link>}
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
               error={error}
               loading={loading}
            />
         )}
      </div>
   );
};

export default FundCollection;
