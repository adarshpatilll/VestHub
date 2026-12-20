import { useState, useEffect, useMemo } from "react";
import { getCalculations } from "../lib/getCalculations";
import { toast } from "sonner";
import SearchSelect from "../components/SearchSelect";
import { toTitleCase } from "../lib/toTitleCase";
import BackButtonOrLink from "../components/BackButtonOrLink";
import { useFundsContext } from "../context/FundContext";
import { motion } from "framer-motion";
import { RefreshCw } from "lucide-react";
import { formatSchemeName } from "../lib/formatSchemeName";

const AddFund = () => {
   const [loadingNav, setLoadingNav] = useState(false);

   const {
      add,
      schemesDataLoading,
      mutating,
      categories,
      schemesData: schemes,
      retryFetchSchemesData,
      setIsFetchSchemesData,
   } = useFundsContext();

   useEffect(() => {
      setIsFetchSchemesData(true);
   }, [setIsFetchSchemesData]);

   const [fundDetails, setFundDetails] = useState({
      folioNumber: "",
      schemeName: "",
      investedAmount: "",
      units: "",
      nav: "",
      navDate: "",
      category: "",
      currentAmount: "",
      pnl: "",
      returns: "",
      amfiCode: "",
   });

   // Find matched scheme whenever schemeName or amfiCode changes
   const matchedFund = useMemo(() => {
      if (!fundDetails.schemeName) return null;

      // Try schemeName + amfiCode
      return (
         schemes.find(
            (data) =>
               data.schemeName === fundDetails.schemeName &&
               data.amfiCode === fundDetails.amfiCode,
         ) ||
         // fallback to amfiCode only
         schemes.find((data) => data.amfiCode === fundDetails.amfiCode) ||
         null
      );
   }, [fundDetails.schemeName, fundDetails.amfiCode, schemes]);

   // Set NAV details when matched fund is found
   useEffect(() => {
      if (!matchedFund) return;

      setLoadingNav(true);

      setFundDetails((prev) => ({
         ...prev,
         nav: matchedFund.latestNav || "",
         navDate: matchedFund.navDate || "",
         amfiCode: matchedFund.amfiCode || "",
      }));

      setLoadingNav(false);
   }, [matchedFund]);

   // Calculate derived values
   useEffect(() => {
      if (fundDetails.units && fundDetails.nav && fundDetails.investedAmount) {
         const { currentAmount, pnl, returns } = getCalculations(
            fundDetails.units,
            fundDetails.nav,
            fundDetails.investedAmount,
         );
         setFundDetails((prev) => ({
            ...prev,
            currentAmount: currentAmount,
            pnl,
            returns,
         }));
      }
   }, [fundDetails.units, fundDetails.nav, fundDetails.investedAmount]);

   const handleAddFund = async () => {
      const requiredFields = [
         "folioNumber",
         "schemeName",
         "category",
         "investedAmount",
         "units",
         "nav",
      ];
      const hasMissing = requiredFields.some(
         (key) =>
            fundDetails[key] === "" ||
            fundDetails[key] === null ||
            fundDetails[key] === undefined,
      );

      if (hasMissing) {
         toast.error("All fields are required");
         return;
      }

      toast.promise(
         add({
            folioNumber: fundDetails.folioNumber,
            schemeName: fundDetails.schemeName,
            investedAmount: fundDetails.investedAmount,
            currentAmount: fundDetails.currentAmount,
            units: fundDetails.units,
            pnl: fundDetails.pnl,
            returns: fundDetails.returns,
            nav: fundDetails.nav,
            navDate: fundDetails.navDate,
            category: fundDetails.category,
            amfiCode: fundDetails.amfiCode,
         }),
         {
            loading: () => {
               return "Adding fund...";
            },
            success: () => {
               setFundDetails({
                  folioNumber: "",
                  schemeName: "",
                  investedAmount: "",
                  units: "",
                  nav: "",
                  navDate: "",
                  category: "",
                  currentAmount: "",
                  pnl: "",
                  returns: "",
                  amfiCode: "",
               });
               return "Fund added successfully";
            },
            error: (error) => {
               return `Failed to add fund: ${error.message || error}`;
            },
         },
      );
   };

   const handleChange = (e) => {
      const { name, value } = e.target;
      setFundDetails((prev) => ({
         ...prev,
         [name]: value,
      }));
   };

   return (
      <div className="mx-auto max-w-5xl">
         <motion.div
            className="w-full space-y-6"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
         >
            {/* Header */}
            <motion.div
               className="flex items-center justify-between"
               initial={{ opacity: 0, y: -20 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ delay: 0.2 }}
            >
               <div>
                  <p className="vh-label mb-2">PORTFOLIO / ADD</p>
                  <h1 className="vh-heading">Add a fund</h1>
                  <p className="vh-subtitle mt-2 text-sm">
                     Enter your holding and we will calculate the rest.
                  </p>
               </div>
               <BackButtonOrLink isLink />
            </motion.div>

            {/* Form */}
            <motion.div
               className="vh-panel space-y-6 p-5 sm:p-7"
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               transition={{ delay: 0.2, duration: 0.4 }}
            >
               <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {/* Folio Number */}
                  <div className="flex flex-col">
                     <label className="vh-label">Folio Number</label>
                     <input
                        type="text"
                        placeholder="e.g. 12345678/90"
                        value={fundDetails.folioNumber}
                        name="folioNumber"
                        onChange={handleChange}
                        className="vh-input mt-2"
                     />
                  </div>

                  {/* Scheme Name */}
                  <div className="flex flex-col">
                     <SearchSelect
                        label="Scheme Name"
                        value={formatSchemeName(fundDetails.schemeName)}
                        autoFocus={false}
                        defaultValue={
                           schemesDataLoading
                              ? "Loading schemes..."
                              : schemes.length
                                ? "Select scheme"
                                : "No schemes loaded"
                        }
                        onChange={(val) =>
                           setFundDetails((prev) => ({
                              ...prev,
                              schemeName: formatSchemeName(val.value),
                              amfiCode: val.amfiCode,
                           }))
                        }
                        forOnChangeReturnsObject={true}
                        options={schemes.map((s) => ({
                           label: formatSchemeName(s.schemeName),
                           value: formatSchemeName(s.schemeName),
                           amfiCode: s.amfiCode,
                        }))}
                     />
                     {!schemesDataLoading && !schemes.length && (
                        <button
                           type="button"
                           onClick={retryFetchSchemesData}
                           className="text-brand mt-1.5 inline-flex items-center gap-1.5 self-start text-xs font-medium hover:underline"
                        >
                           <RefreshCw size={12} /> Retry loading schemes
                        </button>
                     )}
                  </div>

                  {/* Category */}
                  <div className="flex flex-col">
                     <SearchSelect
                        label="Category"
                        value={toTitleCase(fundDetails.category)}
                        defaultValue="Select or create category"
                        allowCreate={true}
                        autoFocus={false}
                        onChange={(val) =>
                           setFundDetails((prev) => ({
                              ...prev,
                              category: val.toLowerCase(),
                           }))
                        }
                        options={categories.map((c) => ({
                           label: toTitleCase(c.name),
                           value: c.name.toLowerCase(),
                        }))}
                     />
                  </div>

                  {/* Invested Amount */}
                  <div className="flex flex-col">
                     <label className="vh-label">Invested Amount (₹)</label>
                     <input
                        type="number"
                        placeholder="e.g. 50000"
                        value={fundDetails.investedAmount}
                        name="investedAmount"
                        onChange={handleChange}
                        className="vh-input mt-2"
                     />
                  </div>

                  {/* Units */}
                  <div className="flex flex-col sm:col-span-2">
                     <label className="vh-label">Units</label>
                     <input
                        type="number"
                        placeholder="e.g. 412.50"
                        value={fundDetails.units}
                        name="units"
                        onChange={handleChange}
                        className="vh-input mt-2"
                     />
                  </div>
               </div>

               {/* Live Calculation Preview */}
               <div className="border-line bg-dark/60 rounded-2xl border p-4 sm:p-5">
                  <div className="mb-3 flex items-center justify-between">
                     <p className="vh-label">Live valuation preview</p>
                     {fundDetails.navDate && (
                        <span className="text-muted text-xs">
                           NAV as of {fundDetails.navDate}
                        </span>
                     )}
                  </div>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                     <div>
                        <p className="text-muted text-xs">Latest NAV</p>
                        <p className="text-light mt-1 text-sm font-semibold tabular-nums">
                           {loadingNav
                              ? "Loading..."
                              : fundDetails.nav
                                ? `₹${fundDetails.nav}`
                                : "—"}
                        </p>
                     </div>
                     <div>
                        <p className="text-muted text-xs">Current Value</p>
                        <p className="text-light mt-1 text-sm font-semibold tabular-nums">
                           {fundDetails.currentAmount !== ""
                              ? `₹${Number(fundDetails.currentAmount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : "—"}
                        </p>
                     </div>
                     <div>
                        <p className="text-muted text-xs">Profit / Loss</p>
                        <p
                           className={`mt-1 text-sm font-semibold tabular-nums ${
                              fundDetails.pnl === ""
                                 ? "text-muted"
                                 : Number(fundDetails.pnl) >= 0
                                   ? "vh-profit"
                                   : "vh-loss"
                           }`}
                        >
                           {fundDetails.pnl !== ""
                              ? `${Number(fundDetails.pnl) >= 0 ? "+" : "−"}₹${Math.abs(Number(fundDetails.pnl)).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : "—"}
                        </p>
                     </div>
                     <div>
                        <p className="text-muted text-xs">Returns</p>
                        <p
                           className={`mt-1 text-sm font-semibold tabular-nums ${
                              fundDetails.returns === ""
                                 ? "text-muted"
                                 : Number(fundDetails.returns) >= 0
                                   ? "vh-profit"
                                   : "vh-loss"
                           }`}
                        >
                           {fundDetails.returns !== ""
                              ? `${Number(fundDetails.returns) > 0 ? "+" : ""}${fundDetails.returns}%`
                              : "—"}
                        </p>
                     </div>
                  </div>
               </div>

               <div className="flex justify-end">
                  <button
                     type="button"
                     onClick={handleAddFund}
                     disabled={mutating}
                     className="vh-button w-full sm:w-auto sm:min-w-44"
                  >
                     {mutating ? "Adding..." : "Add Fund"}
                  </button>
               </div>
            </motion.div>
         </motion.div>
      </div>
   );
};

export default AddFund;
