import { useEffect, useState } from "react";
import { Wrench, RefreshCw, LogOut, Clock, AlertCircle } from "lucide-react";
import StartupBackdrop from "./StartupBackdrop";
import VestHubLogo from "./VestHubLogo";

const formatCountdown = (ms) => {
   const totalSeconds = Math.max(0, Math.floor(ms / 1000));
   const days = Math.floor(totalSeconds / 86400);
   const hours = Math.floor((totalSeconds % 86400) / 3600);
   const minutes = Math.floor((totalSeconds % 3600) / 60);
   const seconds = totalSeconds % 60;
   const pad = (n) => String(n).padStart(2, "0");

   return days > 0
      ? `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
      : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
};

const MaintenanceScreen = ({ maintenance, user, onSignOut }) => {
   const targetTs = maintenance?.etaTimestamp
      ? maintenance.etaTimestamp.getTime()
      : null;
   const [now, setNow] = useState(() => Date.now());

   useEffect(() => {
      if (!targetTs) return;
      setNow(Date.now());
      const id = window.setInterval(() => setNow(Date.now()), 1000);
      return () => window.clearInterval(id);
   }, [targetTs]);

   const remainingMs = targetTs !== null ? targetTs - now : null;
   const isDelayed = remainingMs !== null && remainingMs <= 0;

   return (
      <section className="bg-dark fixed inset-0 z-50 flex h-dvh w-full items-center justify-center overflow-y-auto px-4 py-8">
         <StartupBackdrop reduceMotion={false} />
         <div className="vh-panel relative z-10 w-full max-w-md p-6 text-center shadow-2xl sm:p-8">
            <div className="mb-5 flex justify-center">
               <VestHubLogo compact />
            </div>

            <div className="bg-brand/12 text-brand border-brand/25 mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl border">
               <Wrench size={22} />
            </div>

            <h1 className="vh-heading text-2xl">
               {maintenance?.title || "We'll be right back"}
            </h1>
            <p className="text-muted mt-2.5 text-sm leading-relaxed">
               {maintenance?.message ||
                  "VestHub is currently undergoing scheduled maintenance. Your portfolio and funds are safe."}
            </p>

            {maintenance?.eta && (
               <div className="mt-4 flex flex-col items-center gap-2">
                  <p className="border-line bg-surface-raised/70 text-light inline-block rounded-xl border px-3.5 py-1.5 text-xs font-medium">
                     Estimated return: {maintenance.eta}
                  </p>

                  {remainingMs !== null && !isDelayed && (
                     <div className="bg-brand/12 text-brand border-brand/30 inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold tabular-nums">
                        <Clock size={13} />
                        <span>Resuming in {formatCountdown(remainingMs)}</span>
                     </div>
                  )}

                  {isDelayed && (
                     <div className="text-vh-red inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/12 px-3.5 py-1.5 text-xs font-semibold">
                        <AlertCircle size={13} />
                        <span>Delayed — taking longer than expected</span>
                     </div>
                  )}
               </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
               <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="vh-button inline-flex items-center gap-2 px-4 py-2.5 text-sm"
               >
                  <RefreshCw size={15} />
                  Check again
               </button>

               {user && onSignOut && (
                  <button
                     type="button"
                     onClick={onSignOut}
                     className="vh-chip hover:text-light inline-flex items-center gap-2 px-4 py-2.5 text-sm transition-colors"
                  >
                     <LogOut size={15} />
                     Sign out
                  </button>
               )}
            </div>

            {!user && (
               <p className="mt-5">
                  <a
                     href="/login"
                     className="text-muted hover:text-light text-xs underline-offset-4 hover:underline"
                  >
                     Administrator sign in
                  </a>
               </p>
            )}
         </div>
      </section>
   );
};

export default MaintenanceScreen;
