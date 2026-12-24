import { useCallback, useEffect, useMemo, useState } from "react";
import { Outlet, ScrollRestoration } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { useAuthContext } from "../context/AuthContext";
import { useFundsContext } from "../context/FundContext";
import Navbar from "./Navbar";
import Footer from "./Footer";
import GlobalBanner from "./GlobalBanner";
import PortfolioChatDrawer from "./PortfolioChatDrawer";
import Tooltip from "./Tooltip";

const sidebarStorageKey = "vesthub-sidebar-collapsed";

const Layout = () => {
   const { user } = useAuthContext();
   const { funds = [], loading } = useFundsContext();
   const [chatOpen, setChatOpen] = useState(false);
   const [chatSeed, setChatSeed] = useState(null);

   const specialUser =
      user?.email === import.meta.env.VITE_USER_EMAIL_FOR_DATA_MANIPULATION;

   const chatTotals = useMemo(
      () =>
         funds.reduce(
            (acc, fund) => {
               acc.invested += Number(fund.investedAmount) || 0;
               if (!specialUser || fund.category !== "el & insurance (2022)") {
                  acc.current += Number(fund.currentAmount) || 0;
               }
               return acc;
            },
            { invested: 0, current: 0 },
         ),
      [funds, specialUser],
   );

   const openPortfolioChat = useCallback((seed = null) => {
      if (seed) setChatSeed(seed);
      setChatOpen(true);
   }, []);

   const handleSeedConsumed = useCallback(() => {
      setChatSeed(null);
   }, []);

   const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
      try {
         return window.localStorage.getItem(sidebarStorageKey) === "true";
      } catch {
         return false;
      }
   });

   useEffect(() => {
      try {
         window.localStorage.setItem(sidebarStorageKey, String(sidebarCollapsed));
      } catch {
         // The sidebar still works for this session if storage is blocked.
      }
   }, [sidebarCollapsed]);

   return (
      <div
         className="bg-dark text-light flex min-h-dvh flex-col overflow-x-clip"
         style={{ "--vh-sidebar-width": sidebarCollapsed ? "5rem" : "15rem" }}
      >
         <ScrollRestoration />
         <Navbar
            sidebarCollapsed={sidebarCollapsed}
            onToggleSidebar={() => setSidebarCollapsed((collapsed) => !collapsed)}
         />
         <main className="flex-1 px-4 pt-24 pb-28 sm:px-6 md:ml-[var(--vh-sidebar-width)] md:px-8 md:pb-12 motion-safe:transition-[margin-left] motion-safe:duration-300 motion-safe:ease-in-out">
            <div className="mx-auto max-w-7xl">
               <GlobalBanner />
               <Outlet context={{ openPortfolioChat }} />
            </div>
         </main>
         <Footer />

         {!loading && funds.length > 0 && !chatOpen && (
            <div className="fixed right-4 bottom-24 z-40 sm:right-6 md:bottom-6">
               <Tooltip label="Ask VestHub AI" side="left">
                  <button
                     type="button"
                     onClick={() => openPortfolioChat()}
                     aria-label="Open VestHub AI Assistant"
                     className="vh-button group flex size-12 items-center justify-center rounded-full p-0 shadow-lg shadow-black/30 transition-transform hover:scale-105 active:scale-95 sm:h-12 sm:w-auto sm:gap-2 sm:px-4"
                  >
                     <Sparkles size={18} />
                     <span className="hidden text-xs font-semibold sm:inline">
                        Ask AI
                     </span>
                  </button>
               </Tooltip>
            </div>
         )}

         <PortfolioChatDrawer
            open={chatOpen}
            onClose={() => setChatOpen(false)}
            funds={funds}
            totals={chatTotals}
            seedRequest={chatSeed}
            onSeedConsumed={handleSeedConsumed}
         />
      </div>
   );
};

export default Layout;
