import { useEffect, useState } from "react";
import { Outlet, ScrollRestoration } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import GlobalBanner from "./GlobalBanner";

const sidebarStorageKey = "vesthub-sidebar-collapsed";

const Layout = () => {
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
               <Outlet />
            </div>
         </main>
         <Footer />
      </div>
   );
};

export default Layout;
