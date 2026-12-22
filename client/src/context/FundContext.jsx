import {
   createContext,
   useContext,
   useState,
   useEffect,
   useCallback,
} from "react";
// Import auth context to get current user
import { useAuthContext } from "./AuthContext";
// Import server timestamp for Firestore
import { serverTimestamp } from "firebase/firestore";
// Import Firestore functions for data operations
import {
   getFunds,
   getCategory,
   addFund,
   editFund,
   deleteFund,
   fetchAllDataFromApi,
   getSendersWhoSharedWithMe,
} from "../firebase/data";
// Import utility functions to update funds with latest NAV
import {
   updateUserFundsWithLatestNav,
   updateSharedFundsWithLatestNav,
} from "../lib/updateFundsWithNAV";
import { attachPeriodNavHistory } from "../lib/periodReturns";

// Create context for funds
const FundsContext = createContext();

// Provider component to wrap the app and provide funds state
export const FundsProvider = ({ children }) => {
   const [funds, setFunds] = useState([]);
   const [sharedFunds, setSharedFunds] = useState({});
   const [hasSharedSenders, setHasSharedSenders] = useState(false);

   const [schemesData, setSchemesData] = useState([]);
   const [categories, setCategories] = useState([]);

   const [fundsLoading, setFundsLoading] = useState(true);
   const [periodHistoryLoading, setPeriodHistoryLoading] = useState(false);
   const [schemesDataLoading, setSchemesDataLoading] = useState(false);
   const [categoriesLoading, setCategoriesLoading] = useState(false);
   const [mutating, setMutating] = useState(false);
   const [loading, setLoading] = useState(true);

   const [error, setError] = useState(null);

   const { user } = useAuthContext();

   const [isFetchSharedFunds, setIsFetchSharedFunds] = useState(false);
   const [isFetchCategories, setIsFetchCategories] = useState(false);
   const [isFetchSchemesData, setIsFetchSchemesData] = useState(false);

   const fetchFunds = async () => {
      setFundsLoading(true);
      setPeriodHistoryLoading(true);
      try {
         const data = await getFunds();
         setFunds(data);
         setFundsLoading(false);

         const userFunds = await updateUserFundsWithLatestNav(data, {
            saveToFirestore: true,
         });
         setFunds(userFunds);

         const withHistory = await attachPeriodNavHistory(userFunds);
         setFunds(withHistory);
      } catch (err) {
         setError(err.message);
      } finally {
         setFundsLoading(false);
         setPeriodHistoryLoading(false);
      }
   };

   const fetchSchemeData = useCallback(async () => {
      setSchemesDataLoading(true);
      try {
         const data = await fetchAllDataFromApi();
         setSchemesData(Array.isArray(data) ? data : []);
      } catch (err) {
         setError(err.message);
      } finally {
         setSchemesDataLoading(false);
      }
   }, []);

   const fetchCategories = async () => {
      setCategoriesLoading(true);
      try {
         // Fetch categories from Firestore
         const data = await getCategory();
         setCategories(data);
      } catch (err) {
         setError(err.message);
      } finally {
         setCategoriesLoading(false);
      }
   };

   const fetchSharedFunds = async () => {
      try {
         const data = await updateSharedFundsWithLatestNav({
            saveToFirestore: true,
         });
         setSharedFunds(data);
      } catch (err) {
         setError(err.message);
      }
   };

   // --- Add fund ---
   const add = useCallback(async (fundData) => {
      setMutating(true);
      try {
         // Normalize category: lowercase + trim to avoid duplicates like "Equity" vs "equity "
         const normalizeCategory = fundData.category
            ? fundData.category.trim().toLowerCase()
            : "";

         // Save new fund in Firestore
         const newFund = await addFund({
            ...fundData,
            category: normalizeCategory,
            createdAt: serverTimestamp(),
         });

         // Enrich fund with latest NAV details
         const enrichedFund = (
            await updateUserFundsWithLatestNav([newFund])
         )[0];
         const [fundWithHistory] = await attachPeriodNavHistory([enrichedFund]);

         // Add the new fund to state
         setFunds((prev) => [...prev, fundWithHistory]);

         // --- Update categories state ---
         if (normalizeCategory) {
            setCategories((prev) => {
               // Check if category already exists
               const existing = prev.find(
                  (c) => c.name.toLowerCase() === normalizeCategory,
               );

               if (existing) {
                  // If category exists → increment its count
                  return prev.map((c) =>
                     c.name.toLowerCase() === normalizeCategory
                        ? { ...c, count: (c.count ?? 0) + 1 }
                        : c,
                  );
               } else {
                  // If category does not exist → create new with count = 1
                  return [...prev, { name: normalizeCategory, count: 1 }];
               }
            });
         }
      } catch (err) {
         // Store error in context state
         setError(err.message);
         throw err;
      } finally {
         // Stop loading regardless of success or failure
         setMutating(false);
      }
   }, []);

   // --- Edit fund ---
   const edit = useCallback(
      async (fundId, updatedData) => {
         setMutating(true);
         try {
            const oldFund = funds.find((f) => f.id === fundId);

            const { periodNavHistory, ...persistedData } = updatedData;
            await editFund(fundId, {
               ...persistedData,
               updatedAt: serverTimestamp(),
            });

            const schemeChanged = String(oldFund?.amfiCode ?? "") !== String(updatedData.amfiCode ?? "");
            const history = schemeChanged
               ? (await attachPeriodNavHistory([persistedData]))[0].periodNavHistory
               : (periodNavHistory ?? oldFund?.periodNavHistory ?? []);

            // set funds
            setFunds((prev) =>
               prev.map((f) =>
                  f.id === fundId
                     ? { ...f, ...persistedData, periodNavHistory: history, updatedAt: new Date() }
                     : f,
               ),
            );

            // set categories if category changed
            if (oldFund?.category !== updatedData?.category) {
               setCategories((prev) => {
                  const oldCat = oldFund?.category?.toLowerCase();
                  const newCat = updatedData.category?.toLowerCase();

                  let updated = prev.map((c) => {
                     if (c.name.toLowerCase() === oldCat)
                        return { ...c, count: c.count - 1 };
                     if (c.name.toLowerCase() === newCat)
                        return { ...c, count: c.count + 1 };
                     return c;
                  });

                  // If new category did not exist before, add it
                  if (!updated.find((c) => c.name.toLowerCase() === newCat)) {
                     updated.push({ name: updatedData.category, count: 1 });
                  }

                  // Remove category if its count drops to 0
                  updated = updated.filter((c) => c.count > 0);

                  return updated;
               });
            }
         } catch (err) {
            setError(err.message);
            throw err;
         } finally {
            setMutating(false);
         }
      },
      [funds],
   );

   // --- Delete fund ---
   const remove = useCallback(
      async (fundId) => {
         setMutating(true);
         try {
            const fundIdCategory = funds.find((f) => f.id === fundId)?.category;

            await deleteFund(fundId);
            setFunds((prev) => prev.filter((f) => f.id !== fundId));

            setCategories((prev) =>
               prev
                  .map((c) => {
                     if (
                        c.name.toLowerCase() === fundIdCategory.toLowerCase()
                     ) {
                        return { ...c, count: c.count - 1 };
                     }
                     return c;
                  })
                  .filter((c) => c.count > 0),
            );
         } catch (err) {
            setError(err.message);
            throw err;
         } finally {
            setMutating(false);
         }
      },
      [funds],
   );

   // --- Refresh NAV for all funds anytime ---
   const refreshNav = useCallback(async () => {
      if (!funds.length) return;

      setPeriodHistoryLoading(true);
      try {
         const previousHistoryById = new Map(
            funds.map((f) => [f.id, f.periodNavHistory || []]),
         );
         const fundsWithoutTransientHistory = funds.map((fund) =>
            Object.fromEntries(
               Object.entries(fund).filter(([key]) => key !== "periodNavHistory"),
            ),
         );
         const enriched = await updateUserFundsWithLatestNav(
            fundsWithoutTransientHistory,
            {
               saveToFirestore: true,
            },
         );
         const withPreviousHistory = enriched.map((fund) => ({
            ...fund,
            periodNavHistory: previousHistoryById.get(fund.id) || [],
         }));

         setFunds(await attachPeriodNavHistory(withPreviousHistory));
      } finally {
         setPeriodHistoryLoading(false);
      }
   }, [funds]);

   // Fetch Self funds and check shared-fund senders on user login
   useEffect(() => {
      let cancelled = false;
      if (user) {
         fetchFunds();
         getSendersWhoSharedWithMe()
            .then((senders) => {
               if (!cancelled) {
                  setHasSharedSenders(
                     Array.isArray(senders) && senders.length > 0,
                  );
               }
            })
            .catch(() => {
               if (!cancelled) setHasSharedSenders(false);
            });
      } else {
         setFunds([]);
         setCategories([]);
         setSharedFunds({});
         setHasSharedSenders(false);
         setFundsLoading(false);
         setPeriodHistoryLoading(false);
         setLoading(false);
      }
      return () => {
         cancelled = true;
      };
   }, [user]);

   // Fetch shared funds when isFetchSharedFunds is true (/shared-funds === true)
   useEffect(() => {
      if (isFetchSharedFunds && user) {
         fetchSharedFunds();
      }
   }, [isFetchSharedFunds, user]);

   // Fetch categories when isFetchCategories is true (/funds === true)
   useEffect(() => {
      if (isFetchCategories && user) {
         fetchCategories();
      }
   }, [isFetchCategories, user]);

   // Fetch schemes data when isFetchSchemesData is true (/add-fund === true)
   useEffect(() => {
      if (isFetchSchemesData && user && schemesData.length === 0) {
         fetchSchemeData();
      }
   }, [isFetchSchemesData, user, schemesData.length, fetchSchemeData]);

   // --- Set global loading (tracks initial funds load only) ---
   useEffect(() => {
      setLoading(fundsLoading);
   }, [fundsLoading]);

   return (
      <FundsContext.Provider
         value={{
            funds,
            sharedFunds,
            hasSharedSenders,
            schemesData,
            categories,
            loading,
            fundsLoading,
            periodHistoryLoading,
            schemesDataLoading,
            categoriesLoading,
            mutating,
            error,
            add,
            edit,
            remove,
            refreshNav,
            retryFetchSchemesData: fetchSchemeData,
            setIsFetchSharedFunds,
            setIsFetchCategories,
            setIsFetchSchemesData,
         }}
      >
         {children}
      </FundsContext.Provider>
   );
};

export const useFundsContext = () => useContext(FundsContext);
