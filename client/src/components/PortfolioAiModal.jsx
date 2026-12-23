import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
   AlertTriangle,
   CheckCircle2,
   Lightbulb,
   RefreshCw,
   ShieldAlert,
   Sparkles,
   X,
} from "lucide-react";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import { fetchPortfolioHealthInsight } from "../lib/aiInsights";

const RISK_BADGE_CLASS = {
   Low: "bg-positive/12 text-positive border-positive/30",
   Moderate: "bg-brand/12 text-brand border-brand/30",
   High: "bg-negative/12 text-negative border-negative/30",
};

const PortfolioAiModal = ({ open, onClose, funds = [], totals = {} }) => {
   useBodyScrollLock(Boolean(open));
   const reduceMotion = usePrefersReducedMotion();

   const [loading, setLoading] = useState(false);
   const [error, setError] = useState("");
   const [insight, setInsight] = useState(null);
   const [meta, setMeta] = useState(null);
   const [language, setLanguage] = useState("en");

   const loadInsight = useCallback(
      async (force = false, targetLang = language) => {
         if (!funds.length) return;
         setLoading(true);
         setError("");
         try {
            const res = await fetchPortfolioHealthInsight(funds, totals, {
               force,
               language: targetLang,
            });
            setInsight(res.data);
            setMeta(res.meta);
         } catch (err) {
            setError(
               err?.message ||
                  "AI insights are temporarily unavailable — please try again shortly.",
            );
         } finally {
            setLoading(false);
         }
      },
      [funds, totals, language],
   );

   useEffect(() => {
      if (open) {
         loadInsight(false);
      }
   }, [open, loadInsight]);

   useEffect(() => {
      if (!open) return;
      const onKey = (e) => {
         if (e.key === "Escape") onClose?.();
      };
      document.addEventListener("keydown", onKey);
      return () => document.removeEventListener("keydown", onKey);
   }, [open, onClose]);

   const score = Math.max(
      0,
      Math.min(100, Number(insight?.diversificationScore) || 0),
   );

   return (
      <AnimatePresence>
         {open && (
            <motion.div
               initial={reduceMotion ? false : { opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={reduceMotion ? undefined : { opacity: 0 }}
               transition={{ duration: reduceMotion ? 0 : 0.16 }}
               onClick={onClose}
               className="fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/75 p-4 backdrop-blur-sm"
            >
               <motion.div
                  initial={
                     reduceMotion
                        ? false
                        : { opacity: 0, scale: 0.96, y: 12 }
                  }
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={
                     reduceMotion
                        ? undefined
                        : { opacity: 0, scale: 0.96, y: 8 }
                  }
                  transition={{ duration: reduceMotion ? 0 : 0.2 }}
                  onClick={(e) => e.stopPropagation()}
                  className="vh-panel hide-scrollbar max-h-[88dvh] w-full max-w-2xl overflow-y-auto p-5 shadow-2xl sm:p-6"
               >
                  {/* Header */}
                  <div className="border-line flex items-start justify-between gap-3 border-b pb-4">
                     <div className="flex items-center gap-2.5">
                        <div className="bg-brand/12 text-brand border-brand/30 flex size-10 shrink-0 items-center justify-center rounded-xl border">
                           <Sparkles size={18} />
                        </div>
                        <div>
                           <h2 className="vh-heading text-lg sm:text-xl">
                              VestHub AI Health Check
                           </h2>
                           <p className="text-muted text-xs">
                              Anonymized portfolio insights powered by Gemini
                           </p>
                        </div>
                     </div>

                     <div className="flex items-center gap-1.5">
                        <div className="border-line bg-surface-raised/80 mr-1 flex items-center rounded-xl border p-0.5 text-[11px] font-medium">
                           {[
                              ["en", "EN"],
                              ["hinglish", "Hinglish"],
                           ].map(([code, label]) => (
                              <button
                                 key={code}
                                 type="button"
                                 disabled={loading}
                                 onClick={() => {
                                    if (language === code) return;
                                    setLanguage(code);
                                 }}
                                 className={
                                    "rounded-lg px-2 py-1 transition-colors " +
                                    (language === code
                                       ? "bg-brand/15 text-brand font-semibold"
                                       : "text-muted hover:text-light")
                                 }
                              >
                                 {label}
                              </button>
                           ))}
                        </div>
                        <button
                           type="button"
                           onClick={() => loadInsight(true)}
                           disabled={loading}
                           title="Refresh AI insights"
                           className="border-line bg-surface-raised/80 text-muted hover:text-light grid size-8 place-items-center rounded-xl border transition-colors disabled:opacity-50"
                        >
                           <RefreshCw
                              size={14}
                              className={loading ? "animate-spin" : ""}
                           />
                        </button>
                        <button
                           type="button"
                           onClick={onClose}
                           aria-label="Close AI insights"
                           className="border-line bg-surface-raised/80 text-muted hover:text-light grid size-8 place-items-center rounded-xl border transition-colors"
                        >
                           <X size={16} />
                        </button>
                     </div>
                  </div>

                  {/* Body */}
                  <div className="mt-4 space-y-4">
                     {loading && (
                        <div className="space-y-3 py-4">
                           <div className="bg-surface-raised/80 h-5 w-3/4 animate-pulse rounded-lg" />
                           <div className="bg-surface-raised/70 h-20 w-full animate-pulse rounded-xl" />
                           <div className="grid gap-3 sm:grid-cols-2">
                              <div className="bg-surface-raised/70 h-28 animate-pulse rounded-xl" />
                              <div className="bg-surface-raised/70 h-28 animate-pulse rounded-xl" />
                           </div>
                        </div>
                     )}

                     {!loading && error && (
                        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
                           <div className="flex items-start gap-2.5">
                              <AlertTriangle
                                 size={18}
                                 className="mt-0.5 shrink-0 text-amber-400"
                              />
                              <div>
                                 <p className="text-light font-medium">
                                    Couldn&apos;t generate insights right now
                                 </p>
                                 <p className="text-muted mt-1 text-xs">
                                    {error}
                                 </p>
                                 <button
                                    type="button"
                                    onClick={() => loadInsight(true)}
                                    className="vh-chip hover:text-light mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                                 >
                                    <RefreshCw size={12} /> Try again
                                 </button>
                              </div>
                           </div>
                        </div>
                     )}

                     {!loading && !error && insight && (
                        <>
                           {/* Score & Risk */}
                           <div className="border-line bg-surface-raised/50 rounded-2xl border p-4">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                 <span
                                    className={
                                       "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold " +
                                       (RISK_BADGE_CLASS[insight.riskLevel] ||
                                          RISK_BADGE_CLASS.Moderate)
                                    }
                                 >
                                    <ShieldAlert size={13} />
                                    {insight.riskLevel} Risk
                                 </span>

                                 <span className="text-light text-xs font-semibold tabular-nums">
                                    Diversification: {score}/100
                                 </span>
                              </div>

                              <div className="bg-dark/60 mt-2.5 h-2 w-full overflow-hidden rounded-full">
                                 <div
                                    className="bg-brand h-full rounded-full transition-all duration-500"
                                    style={{ width: `${score}%` }}
                                 />
                              </div>

                              <p className="text-light mt-3 text-sm leading-relaxed font-medium">
                                 {insight.headline}
                              </p>
                           </div>

                           {/* Strengths & Risks */}
                           <div className="grid gap-3 sm:grid-cols-2">
                              <div className="border-line bg-surface-raised/40 rounded-2xl border p-4">
                                 <p className="text-positive flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
                                    <CheckCircle2 size={14} /> Strengths
                                 </p>
                                 <ul className="text-light/90 mt-2.5 space-y-2 text-xs leading-relaxed">
                                    {(insight.strengths || []).map((item, idx) => (
                                       <li key={idx} className="flex gap-2">
                                          <span className="text-positive">•</span>
                                          <span>{item}</span>
                                       </li>
                                    ))}
                                 </ul>
                              </div>

                              <div className="border-line bg-surface-raised/40 rounded-2xl border p-4">
                                 <p className="text-negative flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
                                    <AlertTriangle size={14} /> Watchouts
                                 </p>
                                 <ul className="text-light/90 mt-2.5 space-y-2 text-xs leading-relaxed">
                                    {(insight.risks || []).map((item, idx) => (
                                       <li key={idx} className="flex gap-2">
                                          <span className="text-negative">•</span>
                                          <span>{item}</span>
                                       </li>
                                    ))}
                                 </ul>
                              </div>
                           </div>

                           {/* Action Items */}
                           <div className="border-line bg-surface-raised/40 rounded-2xl border p-4">
                              <p className="text-brand flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
                                 <Lightbulb size={14} /> Suggested Next Steps
                              </p>
                              <ul className="text-light/90 mt-2.5 space-y-2 text-xs leading-relaxed">
                                 {(insight.actionItems || []).map((item, idx) => (
                                    <li key={idx} className="flex gap-2">
                                       <span className="text-brand font-semibold">
                                          {idx + 1}.
                                       </span>
                                       <span>{item}</span>
                                    </li>
                                 ))}
                              </ul>
                           </div>
                        </>
                     )}
                  </div>

                  {/* Footer */}
                  <div className="border-line text-muted mt-5 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-[11px]">
                     <span>
                        Educational &amp; informational only — not SEBI-registered
                        investment advice.
                     </span>
                     {meta?.model && (
                        <span className="opacity-75">
                           {meta.model}
                           {meta.cache === "lambda-hit" ? " • cached" : ""}
                        </span>
                     )}
                  </div>
               </motion.div>
            </motion.div>
         )}
      </AnimatePresence>
   );
};

export default PortfolioAiModal;
