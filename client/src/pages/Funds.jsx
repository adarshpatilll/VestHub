import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { WalletCards, Pencil, CirclePlus, UsersRound, ArrowUpRight } from "lucide-react";
import { getSendersWhoSharedWithMe } from "../firebase/data";
import { useFundsContext } from "../context/FundContext";

const Funds = () => {
   const location = useLocation();
   const isBase = location.pathname === "/funds";
   const [senders, setSenders] = useState([]);
   const { setIsFetchCategories } = useFundsContext();
   useEffect(() => { setIsFetchCategories(true); }, [setIsFetchCategories]);
   useEffect(() => {
      getSendersWhoSharedWithMe().then(setSenders).catch(() => setSenders([]));
   }, []);
   const actions = [
      { icon: WalletCards, title: "View funds", detail: "Explore all your holdings and returns", to: "view-funds" },
      { icon: CirclePlus, title: "Add fund", detail: "Track a new investment", to: "add-fund" },
      { icon: Pencil, title: "Edit funds", detail: "Update or remove saved holdings", to: "edit-funds" },
   ];
   if (senders.length) actions.push({ icon: UsersRound, title: "Shared funds", detail: "See portfolios shared with you", to: "shared-funds" });
   return isBase ? <section className="space-y-6">
      <div><p className="vh-label mb-2">Portfolio</p><h1 className="vh-heading text-3xl">Manage funds</h1><p className="vh-subtitle mt-1 text-sm">Everything you need to keep your investments organised.</p></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{actions.map(({ icon: Icon, title, detail, to }) => <Link key={to} to={to} className="vh-panel group flex min-h-44 flex-col justify-between p-5 transition-all hover:-translate-y-1 hover:border-brand/50">
         <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand"><Icon size={20} /></span>
         <div className="flex items-end justify-between gap-3"><div><h2 className="text-base font-semibold">{title}</h2><p className="mt-1 text-xs text-muted">{detail}</p></div><ArrowUpRight size={18} className="shrink-0 text-muted group-hover:text-brand" /></div>
      </Link>)}</div>
   </section> : <Outlet />;
};
export default Funds;
