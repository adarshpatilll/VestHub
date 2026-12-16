import { NavLink, Link } from "react-router-dom";
import { LayoutDashboard, WalletCards, CirclePlus, UsersRound, Settings, LogOut } from "lucide-react";
import { toast } from "sonner";
import { useAuthContext } from "../context/AuthContext";

const links = [
   { to: "/", label: "Overview", icon: LayoutDashboard, exact: true },
   { to: "/funds/view-funds", label: "My funds", icon: WalletCards },
   { to: "/funds/add-fund", label: "Add fund", icon: CirclePlus },
   { to: "/funds/shared-funds", label: "Shared funds", icon: UsersRound },
   { to: "/account", label: "Account", icon: Settings },
];

const Navbar = () => {
   const { user, logoutUser } = useAuthContext();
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
         <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line bg-[#0e151d] px-4 py-6 md:flex">
            <Link to="/" className="px-3 text-2xl font-bold tracking-tight text-brand">VestHub</Link>
            <p className="px-3 pt-1 text-[10px] font-medium tracking-[.2em] text-muted">INVESTMENT SPACE</p>
            <nav className="mt-10 flex flex-col gap-1" aria-label="Main navigation">
               {links.map(({ to, label, icon: Icon, exact }) => (
                  <NavLink key={to} to={to} end={exact}
                     className={({ isActive }) => "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors " + (isActive ? "bg-[#352c1b] text-brand" : "text-muted hover:bg-surface-raised hover:text-light")}>
                     <Icon size={18} strokeWidth={1.8} />
                     {label}
                  </NavLink>
               ))}
            </nav>
            <div className="mt-auto border-t border-line pt-4">
               <p className="truncate px-3 text-xs text-muted">{user?.email || "Investor"}</p>
               <button onClick={logout} className="mt-3 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm text-muted hover:bg-surface-raised hover:text-light">
                  <LogOut size={18} /> Sign out
               </button>
            </div>
         </aside>
         <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-dark/95 px-5 backdrop-blur-xl md:left-60 md:px-8">
            <Link to="/" className="text-xl font-bold text-brand md:hidden">VestHub</Link>
            <span className="hidden text-xs text-muted md:block">Your investment space</span>
            <div className="flex items-center gap-3">
               <span className="hidden max-w-48 truncate text-xs text-muted sm:block">{user?.email}</span>
               <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#352c1b] text-xs font-bold text-brand" aria-label="Account avatar">
                  {(user?.displayName || user?.email || "V").slice(0, 2).toUpperCase()}
               </span>
            </div>
         </header>
      </>
   );
};

export default Navbar;
