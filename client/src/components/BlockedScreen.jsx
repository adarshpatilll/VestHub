import { useEffect, useState } from "react";
import { Ban, ShieldOff, LogOut, Clock, AlertCircle, RefreshCw } from "lucide-react";
import StartupBackdrop from "./StartupBackdrop";
import VestHubLogo from "./VestHubLogo";

const formatExpiry = (date) => {
   if (!date || Number.isNaN(date.getTime())) return null;
   return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
   });
};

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

const BlockedScreen = ({ userStatus, userEmail, onSignOut }) => {
   const isDisabled = userStatus?.status === "disabled";
   const expiryText = formatExpiry(userStatus?.bannedUntil);
   const targetTs =
      !isDisabled && userStatus?.bannedUntil
         ? userStatus.bannedUntil.getTime()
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

            <div className="text-vh-red mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl border border-rose-500/25 bg-rose-500/12">
               {isDisabled ? <ShieldOff size={22} /> : <Ban size={22} />}
            </div>

            <h1 className="vh-heading text-2xl">
               {isDisabled ? "Account disabled" : "Account temporarily suspended"}
            </h1>

            <p className="text-muted mt-2.5 text-sm leading-relaxed">
               {isDisabled
                  ? "Your access to VestHub has been disabled by an administrator."
                  : "Your account is temporarily restricted from accessing VestHub."}
            </p>

            {userStatus?.banReason && (
               <div className="border-line bg-surface-raised/70 mt-4 rounded-xl border p-3 text-left text-xs">
                  <p className="text-muted">Reason</p>
                  <p className="text-light mt-1 font-medium">
                     {userStatus.banReason}
                  </p>
               </div>
            )}

            {!isDisabled && expiryText && (
               <div className="mt-4 flex flex-col items-center gap-2">
                  <p className="text-muted text-xs">
                     Access restores on{" "}
                     <span className="text-light font-medium">{expiryText}</span>
                  </p>

                  {remainingMs !== null && !isDelayed && (
                     <div className="bg-brand/12 text-brand border-brand/30 inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold tabular-nums">
                        <Clock size={13} />
                        <span>Time left: {formatCountdown(remainingMs)}</span>
                     </div>
                  )}

                  {isDelayed && (
                     <div className="text-vh-red inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/12 px-3.5 py-1.5 text-xs font-semibold">
                        <AlertCircle size={13} />
                        <span>Restore delayed — awaiting administrator</span>
                     </div>
                  )}
               </div>
            )}

            {userEmail && (
               <p className="text-muted mt-3 text-xs">
                  Signed in as <span className="text-light">{userEmail}</span>
               </p>
            )}

            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
               {isDelayed && (
                  <button
                     type="button"
                     onClick={() => window.location.reload()}
                     className="vh-button inline-flex items-center gap-2 px-4 py-2.5 text-sm"
                  >
                     <RefreshCw size={15} />
                     Refresh
                  </button>
               )}
               <button
                  type="button"
                  onClick={onSignOut}
                  className="vh-chip hover:text-light inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium transition-colors"
               >
                  <LogOut size={15} />
                  Sign out
               </button>
            </div>
         </div>
      </section>
   );
};

export default BlockedScreen;
