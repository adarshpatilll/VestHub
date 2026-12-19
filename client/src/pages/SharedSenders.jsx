import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUpRight, UserRound } from "lucide-react";
import { getSendersWhoSharedWithMe } from "../firebase/data";
import Skeleton from "../components/Skeleton";
import { useFundsContext } from "../context/FundContext";

const SharedSenders = () => {
   const [senders, setSenders] = useState([]);
   const [loading, setLoading] = useState(true);
   const navigate = useNavigate();
   const { setIsFetchSharedFunds } = useFundsContext();

   useEffect(() => {
      setIsFetchSharedFunds(true);
   }, [setIsFetchSharedFunds]);
   useEffect(() => {
      let cancelled = false;
      getSendersWhoSharedWithMe()
         .then((result) => {
            if (!cancelled) setSenders(result);
         })
         .catch((error) => console.error("Error fetching senders:", error))
         .finally(() => {
            if (!cancelled) setLoading(false);
         });
      return () => {
         cancelled = true;
      };
   }, []);

   const openSender = (sender) => {
      localStorage.setItem(
         "senderId",
         JSON.stringify({
            senderId: btoa(sender.senderId),
            senderEmail: btoa(sender.senderEmail),
         }),
      );
      navigate("details", {
         state: { senderId: sender.senderId, senderEmail: sender.senderEmail },
      });
   };

   return (
      <div className="mx-auto max-w-5xl space-y-6">
         <header>
            <p className="vh-label mb-2">COLLABORATION</p>
            <h1 className="vh-heading">Shared with me</h1>
            <p className="vh-subtitle mt-2 text-sm">
               Explore portfolios other investors have shared with you.
            </p>
         </header>
         {loading ? (
            <div className="grid gap-3 sm:grid-cols-2">
               {[1, 2].map((n) => (
                  <Skeleton key={n} className="h-24 w-full rounded-2xl" />
               ))}
            </div>
         ) : senders.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
               {senders.map((sender) => (
                  <button
                     key={sender.senderId}
                     onClick={() => openSender(sender)}
                     className="vh-panel group hover:border-brand/50 flex items-center gap-4 p-5 text-left transition-colors"
                  >
                     <span className="bg-brand/10 text-brand flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                        <UserRound size={21} />
                     </span>
                     <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                           {sender.senderName || sender.senderEmail}
                        </span>
                        <span className="text-muted block truncate text-xs">
                           {sender.senderEmail}
                        </span>
                     </span>
                     <ArrowUpRight
                        size={18}
                        className="text-muted group-hover:text-brand"
                     />
                  </button>
               ))}
            </div>
         ) : (
            <div className="vh-panel py-16 text-center">
               <p className="font-semibold">Nothing shared yet</p>
               <p className="text-muted mt-2 text-sm">
                  Portfolios shared with you will appear here.
               </p>
            </div>
         )}
      </div>
   );
};
export default SharedSenders;
