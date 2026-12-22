import { useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import {
   LayoutDashboard,
   WalletCards,
   CirclePlus,
   UsersRound,
   Settings,
   LogOut,
   PanelLeftClose,
   PanelLeftOpen,
} from "lucide-react";
import { toast } from "sonner";
import { useAuthContext } from "../context/AuthContext";
import { useFundsContext } from "../context/FundContext";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import VestHubLogo from "./VestHubLogo";
import Tooltip from "./Tooltip";

const links = [
   { to: "/", label: "Overview", icon: LayoutDashboard, exact: true },
   { to: "/funds/view-funds", label: "My funds", icon: WalletCards },
   { to: "/funds/add-fund", label: "Add fund", icon: CirclePlus },
   { to: "/funds/shared-funds", label: "Shared funds", icon: UsersRound },
   { to: "/account", label: "Account", icon: Settings },
];

const routeTitles = [
   { match: (p) => p === "/", title: "Portfolio overview" },
   { match: (p) => p === "/funds", title: "Manage portfolio" },
   { match: (p) => p.startsWith("/funds/view-funds"), title: "My funds" },
   { match: (p) => p.startsWith("/funds/edit-funds"), title: "Manage funds" },
   { match: (p) => p.startsWith("/funds/add-fund"), title: "Add fund" },
   {
      match: (p) => p.startsWith("/funds/shared-funds"),
      title: "Shared portfolios",
   },
   { match: (p) => p.startsWith("/account"), title: "Account settings" },
];

const Navbar = ({ sidebarCollapsed, onToggleSidebar }) => {
   const { user, logoutUser } = useAuthContext();
   const { hasSharedSenders } = useFundsContext();
   const { pathname } = useLocation();
   const visibleLinks = hasSharedSenders
      ? links
      : links.filter((link) => link.to !== "/funds/shared-funds");
   const isOnline = useOnlineStatus();
   const [failedPhotoURL, setFailedPhotoURL] = useState(null);
   const photoURL = user?.photoURL;
   const showPhoto = photoURL && photoURL !== failedPhotoURL;
   const toggleLabel = sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar";
   const SidebarToggleIcon = sidebarCollapsed ? PanelLeftOpen : PanelLeftClose;
   const labelVisibility = sidebarCollapsed ? "opacity-0" : "opacity-100";

   const pageTitle =
      routeTitles.find((r) => r.match(pathname))?.title ||
      "Your investment space";

   const logout = async () => {
      try {
         await logoutUser();
         toast.success("Signed out successfully");
      } catch {
         toast.error("Could not sign out. Please try again.");
      }
   };

   return (
      <>
         {/* Navigation sidebar */}
         <aside
            id="desktop-sidebar"
            className="border-line bg-nav fixed inset-y-0 left-0 z-40 hidden w-[var(--vh-sidebar-width)] flex-col overflow-x-hidden overflow-y-auto border-r px-4 py-6 motion-safe:transition-[width] motion-safe:duration-300 motion-safe:ease-in-out md:flex"
         >
            <Tooltip
               label="VestHub home"
               side="right"
               disabled={!sidebarCollapsed}
               className="self-center"
            >
               <Link
                  to="/"
                  aria-label="VestHub home"
                  className="flex w-full items-center px-2"
               >
                  <VestHubLogo showWordmark={!sidebarCollapsed} />
               </Link>
            </Tooltip>

            <p
               aria-hidden={sidebarCollapsed}
               className={
                  "text-muted px-2 pt-1.5 text-[10px] self-center font-medium tracking-[.2em] whitespace-nowrap motion-safe:transition-opacity motion-safe:duration-200 " +
                  labelVisibility
               }
            >
               INVESTMENT SPACE
            </p>

            <nav
               className="mt-8 flex flex-col gap-1"
               aria-label="Main navigation"
            >
               {visibleLinks.map(({ to, label, icon: Icon, exact }) => (
                  <Tooltip
                     key={to}
                     label={label}
                     side="right"
                     disabled={!sidebarCollapsed}
                     className="w-full"
                  >
                     <NavLink
                        to={to}
                        end={exact}
                        aria-label={label}
                        className={({ isActive }) =>
                           "flex w-full items-center gap-3 overflow-hidden rounded-xl px-[0.90625rem] py-3 text-sm font-medium transition-colors " +
                           (isActive ||
                           (to === "/funds/view-funds" &&
                              pathname.startsWith("/funds/edit-funds"))
                              ? "bg-brand-soft text-brand"
                              : "text-muted hover:bg-surface-raised hover:text-light")
                        }
                     >
                        <Icon size={18} strokeWidth={1.8} className="shrink-0" />
                        <span
                           className={
                              "whitespace-nowrap motion-safe:transition-opacity motion-safe:duration-200 " +
                              labelVisibility
                           }
                        >
                           {label}
                        </span>
                     </NavLink>
                  </Tooltip>
               ))}
            </nav>

            <div className="border-line mt-auto border-t pt-4">
               <Tooltip
                  label={user?.email || "Investor"}
                  side="right"
                  disabled={sidebarCollapsed}
                  className="w-full"
               >
                  <p
                     aria-hidden={sidebarCollapsed}
                     className={
                        "text-muted w-full truncate px-2 text-xs motion-safe:transition-opacity motion-safe:duration-200 " +
                        labelVisibility
                     }
                  >
                     {user?.email || "Investor"}
                  </p>
               </Tooltip>
               <Tooltip
                  label="Sign out"
                  side="right"
                  disabled={!sidebarCollapsed}
                  className="mt-3 w-full"
               >
                  <button
                     type="button"
                     onClick={logout}
                     aria-label="Sign out"
                     className="text-muted hover:bg-surface-raised hover:text-vh-red flex w-full items-center gap-3 overflow-hidden rounded-xl px-[0.90625rem] py-3 text-sm transition-colors"
                  >
                     <LogOut size={18} className="shrink-0" />
                     <span
                        className={
                           "whitespace-nowrap motion-safe:transition-opacity motion-safe:duration-200 " +
                           labelVisibility
                        }
                     >
                        Sign out
                     </span>
                  </button>
               </Tooltip>
            </div>
         </aside>

         {/* Header */}
         <header className="border-line bg-dark/95 fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between border-b px-5 backdrop-blur-xl motion-safe:transition-[left] motion-safe:duration-300 motion-safe:ease-in-out md:left-[var(--vh-sidebar-width)] md:px-8">
            <Link
               to="/"
               aria-label="VestHub home"
               className="flex items-center md:hidden"
            >
               <VestHubLogo compact />
            </Link>

            <div className="hidden min-w-0 items-center gap-4 md:flex">
               <Tooltip label={toggleLabel} side="bottom">
                  <button
                     type="button"
                     aria-label={toggleLabel}
                     aria-expanded={!sidebarCollapsed}
                     aria-controls="desktop-sidebar"
                     onClick={onToggleSidebar}
                     className="text-muted hover:bg-surface-raised hover:text-light grid size-9 shrink-0 place-items-center rounded-lg transition-colors"
                  >
                     <SidebarToggleIcon size={18} aria-hidden="true" />
                  </button>
               </Tooltip>
               <span className="text-light/90 truncate text-sm font-medium">
                  {pageTitle}
               </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
               {/* Online Status */}
               <Tooltip
                  label={
                     isOnline
                        ? "Connected to the internet"
                        : "You are offline — live portfolio data is unavailable"
                  }
                  side="bottom"
               >
                  <span
                     role="status"
                     aria-live="polite"
                     className={
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors " +
                        (isOnline
                           ? "border-positive/30 bg-positive/10 text-positive"
                           : "border-negative/35 text-vh-red bg-red-500/15")
                     }
                  >
                     <span
                        aria-hidden="true"
                        className={
                           "size-1.5 rounded-full " +
                           (isOnline ? "bg-positive" : "bg-negative")
                        }
                     />
                     {isOnline ? "Online" : "Offline"}
                  </span>
               </Tooltip>

               {/* Account Link Avatar */}
               <Tooltip label="Account settings" side="bottom">
                  <Link
                     to="/account"
                     className="hover:bg-surface-raised/70 flex items-center gap-3 rounded-full py-1 pr-1 pl-2 transition-colors"
                     aria-label="Account settings"
                  >
                     <span className="text-muted hidden max-w-48 truncate text-xs sm:block">
                        {user?.displayName || user?.email}
                     </span>

                     <span
                        className="border-brand/25 bg-brand-soft text-brand flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border text-xs font-bold"
                        aria-hidden="true"
                     >
                        {showPhoto ? (
                           <img
                              src={photoURL}
                              alt=""
                              className="h-full w-full object-cover"
                              onError={() => setFailedPhotoURL(photoURL)}
                           />
                        ) : (
                           (user?.displayName || user?.email || "V")
                              .slice(0, 2)
                              .toUpperCase()
                        )}
                     </span>
                  </Link>
               </Tooltip>
            </div>
         </header>
      </>
   );
};

export default Navbar;
