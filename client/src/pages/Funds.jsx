import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import {
   WalletCards,
   Pencil,
   CirclePlus,
   UsersRound,
   ArrowUpRight,
} from "lucide-react";
import { getSendersWhoSharedWithMe } from "../firebase/data";
import { useFundsContext } from "../context/FundContext";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";

const Funds = () => {
   const location = useLocation();
   const isBase = location.pathname === "/funds";
   const [senders, setSenders] = useState([]);
   const { setIsFetchCategories } = useFundsContext();
   const reduceMotion = usePrefersReducedMotion();
   const ease = [0.22, 1, 0.36, 1];
   const fadeUp = (delay = 0) =>
      reduceMotion
         ? {}
         : {
              initial: { opacity: 0, y: 12 },
              animate: { opacity: 1, y: 0 },
              transition: { duration: 0.26, delay, ease },
           };

   useEffect(() => {
      setIsFetchCategories(true);
   }, [setIsFetchCategories]);
   useEffect(() => {
      getSendersWhoSharedWithMe()
         .then(setSenders)
         .catch(() => setSenders([]));
   }, []);
   const actions = [
      {
         icon: WalletCards,
         title: "View funds",
         detail: "Explore all your holdings and returns",
         to: "view-funds",
      },
      {
         icon: CirclePlus,
         title: "Add fund",
         detail: "Track a new investment",
         to: "add-fund",
      },
      {
         icon: Pencil,
         title: "Edit funds",
         detail: "Update or remove saved holdings",
         to: "edit-funds",
      },
   ];
   if (senders.length)
      actions.push({
         icon: UsersRound,
         title: "Shared funds",
         detail: "See portfolios shared with you",
         to: "shared-funds",
      });

   return isBase ? (
      <section className="space-y-6">
         <motion.div {...fadeUp(0)}>
            <p className="vh-label mb-2">Portfolio</p>
            <h1 className="vh-heading text-3xl">Manage funds</h1>
            <p className="vh-subtitle mt-1 text-sm">
               Everything you need to keep your investments organised.
            </p>
         </motion.div>
         <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {actions.map(({ icon: Icon, title, detail, to }, idx) => (
               <motion.div
                  key={to}
                  {...fadeUp(0.05 + idx * 0.04)}
                  whileHover={reduceMotion ? undefined : { y: -2 }}
               >
                  <Link
                     to={to}
                     className="vh-panel group hover:border-brand/50 flex min-h-44 flex-col justify-between p-5 transition-colors"
                  >
                     <span className="bg-brand-soft text-brand flex h-10 w-10 items-center justify-center rounded-xl">
                        <Icon size={20} />
                     </span>
                     <div className="flex items-end justify-between gap-3">
                        <div>
                           <h2 className="text-base font-semibold">{title}</h2>
                           <p className="text-muted mt-1 text-xs">{detail}</p>
                        </div>
                        <ArrowUpRight
                           size={18}
                           className="text-muted group-hover:text-brand shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        />
                     </div>
                  </Link>
               </motion.div>
            ))}
         </div>
      </section>
   ) : (
      <Outlet />
   );
};
export default Funds;
