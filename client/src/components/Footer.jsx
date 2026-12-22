import { NavLink, useLocation } from "react-router-dom";
import { LayoutDashboard, WalletCards, CirclePlus, UsersRound, Settings } from "lucide-react";
import { useIOSPWA } from "../hooks/useIOSPWA";
import { useFundsContext } from "../context/FundContext";

const links = [
   { to: "/", label: "Home", icon: LayoutDashboard, end: true },
   { to: "/funds/view-funds", label: "Funds", icon: WalletCards },
   { to: "/funds/add-fund", label: "Add", icon: CirclePlus },
   { to: "/funds/shared-funds", label: "Shared", icon: UsersRound },
   { to: "/account", label: "Account", icon: Settings },
];

const Footer = () => {
   const isIOSPWA = useIOSPWA();
   const { pathname } = useLocation();
   const { hasSharedSenders } = useFundsContext();
   const visibleLinks = hasSharedSenders
      ? links
      : links.filter((link) => link.to !== "/funds/shared-funds");
   return (
      <nav aria-label="Mobile navigation" className={"fixed inset-x-0 bottom-0 z-40 flex items-center justify-around gap-1 border-t border-line bg-nav/95 px-2 pt-2 backdrop-blur-xl md:hidden " + (isIOSPWA ? "h-20 pb-5" : "h-17 pb-2")}>
         {visibleLinks.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
               className={({ isActive }) => "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[10px] font-medium transition-colors " + (isActive || (to === "/funds/view-funds" && pathname.startsWith("/funds/edit-funds")) ? "bg-brand-soft text-brand" : "text-muted")}>
               <Icon size={18} strokeWidth={1.8} />
               <span className="truncate">{label}</span>
            </NavLink>
         ))}
      </nav>
   );
};
export default Footer;
