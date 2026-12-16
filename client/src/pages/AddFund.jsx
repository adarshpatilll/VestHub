import { useState, useEffect, useMemo } from "react";
import { getCalculations } from "../lib/getCalculations";
import { toast } from "sonner";
import SearchSelect from "../components/SearchSelect";
import { toTitleCase } from "../lib/toTitleCase";
import BackButtonOrLink from "../components/BackButtonOrLink";
import { useFundsContext } from "../context/FundContext";
import { motion } from "framer-motion";
import CircularLoader from "../components/CircularLoader";
import { formatSchemeName } from "../lib/formatSchemeName";

const AddFund = () => {
   const [loadingNav, setLoadingNav] = useState(false);

   const {
      add,
      loading,
      categories,
      schemesData: schemes,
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
      const isAllFieldsFilled = Object.values(fundDetails).every(
         (field) => field,
      );

      if (!isAllFieldsFilled) {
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
            loading: "Adding fund...",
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

   if (loading) {
      return <CircularLoader label="Loading Schemes..." />;
   }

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
               <div><p className="vh-label mb-2">PORTFOLIO / ADD</p><h1 className="vh-heading">Add a fund</h1><p className="vh-subtitle mt-2 text-sm">Enter your holding and we will calculate the rest.</p></div>
               <BackButtonOrLink isLink />
            </motion.div>

            {/* Form */}
            <motion.div
               className="vh-panel grid gap-5 p-5 sm:grid-cols-2 sm:p-7"
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               transition={{ delay: 0.3, duration: 0.5 }}
            >
               {/* Folio Number */}
               <div className="flex flex-col">
                  <label className="vh-label">Folio Number</label>
                  <input
                     type="text"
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
                     defaultValue="Select scheme"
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
               </div>

               {/* Category */}
               <div className="flex flex-col">
                  <SearchSelect
                     label="Category"
                     value={toTitleCase(fundDetails.category)}
                     defaultValue="Select category"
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
                  <label className="vh-label">Invested Amount</label>
                  <input
                     type="number"
                     value={fundDetails.investedAmount}
                     name="investedAmount"
                     onChange={handleChange}
                     className="vh-input mt-2"
                  />
               </div>

               {/* Units */}
               <div className="flex flex-col">
                  <label className="vh-label">Units</label>
                  <input
                     type="number"
                     value={fundDetails.units}
                     name="units"
                     onChange={handleChange}
                     className="vh-input mt-2"
                  />
               </div>

               {/* NAV */}
               <div className="flex flex-col">
                  <label className="vh-label">NAV</label>
                  <input
                     type="text"
                     value={loadingNav ? "Loading..." : fundDetails.nav}
                     readOnly
                     className="vh-input mt-2 cursor-not-allowed opacity-65"
                  />
               </div>

               {/* NAV Date */}
               <div className="flex flex-col">
                  <label className="vh-label">NAV Date</label>
                  <input
                     type="text"
                     value={fundDetails.navDate}
                     readOnly
                     className="vh-input mt-2 cursor-not-allowed opacity-65"
                  />
               </div>

               {/* Current Amount */}
               <div className="flex flex-col">
                  <label className="vh-label">Current Amount</label>
                  <input
                     type="text"
                     value={fundDetails.currentAmount}
                     readOnly
                     className="vh-input mt-2 cursor-not-allowed opacity-65"
                  />
               </div>

               {/* PnL */}
               <div className="flex flex-col">
                  <label className="vh-label">PnL</label>
                  <input
                     type="text"
                     value={fundDetails.pnl}
                     readOnly
                     className="vh-input mt-2 cursor-not-allowed opacity-65"
                  />
               </div>

               {/* Returns */}
               <div className="flex flex-col">
                  <label className="vh-label">Returns %</label>
                  <input
                     type="text"
                     value={
                        fundDetails.returns ? `${fundDetails.returns}%` : ""
                     }
                     readOnly
                     className="vh-input mt-2 cursor-not-allowed opacity-65"
                  />
               </div>
            </motion.div>

            <motion.button
               onClick={handleAddFund}
               disabled={loading}
               className={`text-dark w-full rounded-xl bg-brand p-3 font-medium transition-colors hover:bg-yellow-700 md:max-w-sm ${
                  loading ? "cursor-not-allowed bg-yellow-700" : ""
               }`}
               initial={{ opacity: 0, scale: 0.95 }}
               animate={{ opacity: 1, scale: 1 }}
               transition={{ delay: 0.5, duration: 0.3 }}
            >
               {loading ? "Adding..." : "Add Fund"}
            </motion.button>
         </motion.div>
      </div>
   );
};

export default AddFund;
