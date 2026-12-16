import { NavLink } from "react-router-dom";
import { LayoutDashboard, WalletCards, CirclePlus, Settings } from "lucide-react";
import { useIOSPWA } from "../hooks/useIOSPWA";

const links = [
   { to: "/", label: "Home", icon: LayoutDashboard, end: true },
   { to: "/funds/view-funds", label: "Funds", icon: WalletCards },
   { to: "/funds/add-fund", label: "Add", icon: CirclePlus },
   { to: "/account", label: "Account", icon: Settings },
];

const Footer = () => {
   const isIOSPWA = useIOSPWA();
   return (
      <nav aria-label="Mobile navigation" className={"fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-line bg-[#0e151d]/95 px-3 pt-2 backdrop-blur-xl md:hidden " + (isIOSPWA ? "h-20 pb-5" : "h-17 pb-2")}>
         {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
               className={({ isActive }) => "flex min-w-16 flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[10px] font-medium transition-colors " + (isActive ? "bg-[#352c1b] text-brand" : "text-muted")}>
               <Icon size={18} strokeWidth={1.8} />
               {label}
            </NavLink>
         ))}
      </nav>
   );
};
export default Footer;
