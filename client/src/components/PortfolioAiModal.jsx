import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
   AlertTriangle,
   CheckCircle2,
   Lightbulb,
   MessageSquare,
   RefreshCw,
   Sparkles,
   Square,
   Volume2,
   X,
} from "lucide-react";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import { useSpeechReader } from "../hooks/useSpeechReader";
import Tooltip from "./Tooltip";
import {
   formatModelTier,
   parsePortfolioMarkdown,
   streamPortfolioHealthInsight,
} from "../lib/aiInsights";

const FONT_STEPS = [
   { note: "text-xs", body: "text-[11px]", heading: "text-[11px]" },
   { note: "text-sm", body: "text-xs", heading: "text-xs" },
   { note: "text-base", body: "text-sm", heading: "text-xs" },
];
const FONT_STORAGE_KEY = "vh_ai_font_step";

const PortfolioAiModal = ({
   open,
   onClose,
   onAskFollowUp,
   funds = [],
   totals = {},
}) => {
   useBodyScrollLock(Boolean(open));
   const reduceMotion = usePrefersReducedMotion();

   const [streaming, setStreaming] = useState(false);
   const [error, setError] = useState("");
   const [rawText, setRawText] = useState("");
   const [meta, setMeta] = useState(null);
   const [language, setLanguage] = useState("hinglish");
   const {
      isSupported: speechSupported,
      isSpeaking,
      speak,
      stop: stopSpeech,
   } = useSpeechReader();
   const [fontStep, setFontStep] = useState(() => {
      try {
         const saved = Number(window.localStorage.getItem(FONT_STORAGE_KEY));
         return saved >= 0 && saved < FONT_STEPS.length ? saved : 1;
      } catch {
         return 1;
      }
   });
   const abortRef = useRef(null);

   const updateFontStep = (delta) => {
      setFontStep((prev) => {
         const next = Math.max(
            0,
            Math.min(FONT_STEPS.length - 1, prev + delta),
         );
         try {
            window.localStorage.setItem(FONT_STORAGE_KEY, String(next));
         } catch {
            // Ignore storage errors
         }
         return next;
      });
   };
   const fontClasses = FONT_STEPS[fontStep];

   const totalInvested = Number(totals?.invested) || 0;
   const totalCurrent = Number(totals?.current) || 0;
   const stableTotals = useMemo(
      () => ({ invested: totalInvested, current: totalCurrent }),
      [totalInvested, totalCurrent],
   );

   const loadInsight = useCallback(
      async (force = false, targetLang = language) => {
         if (!funds.length) return;

         abortRef.current?.abort();
         const controller = new AbortController();
         abortRef.current = controller;

         setStreaming(true);
         setError("");
         if (force) {
            setRawText("");
            setMeta(null);
         }

         try {
            const res = await streamPortfolioHealthInsight(
               funds,
               stableTotals,
               {
                  force,
                  language: targetLang,
                  signal: controller.signal,
                  onChunk: (accumulatedText, chunkMeta) => {
                     setRawText(accumulatedText);
                     if (chunkMeta && Object.keys(chunkMeta).length > 0) {
                        setMeta(chunkMeta);
                     }
                  },
               },
            );
            setRawText(res.rawText);
            setMeta(res.meta);
         } catch (err) {
            if (err?.name === "AbortError") return;
            setError(
               err?.message ||
                  "AI insights are temporarily unavailable — please try again shortly.",
            );
         } finally {
            if (abortRef.current === controller) {
               setStreaming(false);
            }
         }
      },
      [funds, stableTotals, language],
   );

   useEffect(() => {
      if (open) {
         loadInsight(false, language);
      } else {
         abortRef.current?.abort();
         stopSpeech();
         setStreaming(false);
      }
      return () => {
         abortRef.current?.abort();
         stopSpeech();
      };
   }, [open, language, loadInsight, stopSpeech]);

   useEffect(() => {
      if (!open) return;
      const onKey = (e) => {
         if (e.key === "Escape") onClose?.();
      };
      document.addEventListener("keydown", onKey);
      return () => document.removeEventListener("keydown", onKey);
   }, [open, onClose]);

   const parsed = useMemo(() => parsePortfolioMarkdown(rawText), [rawText]);
   const hasAnyContent = Boolean(
      parsed.note ||
         parsed.strengths.length ||
         parsed.watchouts.length ||
         parsed.tips.length,
   );

   const speechText = useMemo(() => {
      if (!hasAnyContent) return "";
      const parts = [];
      if (parsed.note) parts.push(parsed.note);
      if (parsed.strengths.length) {
         parts.push(`Strengths. ${parsed.strengths.join(". ")}`);
      }
      if (parsed.watchouts.length) {
         parts.push(`Watchouts. ${parsed.watchouts.join(". ")}`);
      }
      if (parsed.tips.length) {
         parts.push(`Suggested tips. ${parsed.tips.join(". ")}`);
      }
      return parts.join(". ");
   }, [hasAnyContent, parsed]);

   return (
      <AnimatePresence>
         {open && (
            <motion.div
               initial={reduceMotion ? false : { opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={reduceMotion ? undefined : { opacity: 0 }}
               transition={{ duration: reduceMotion ? 0 : 0.16 }}
               className="fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/75 p-3 backdrop-blur-sm sm:p-4"
            >
               <motion.div
                  initial={
                     reduceMotion ? false : { opacity: 0, scale: 0.96, y: 12 }
                  }
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={
                     reduceMotion
                        ? undefined
                        : { opacity: 0, scale: 0.96, y: 8 }
                  }
                  transition={{ duration: reduceMotion ? 0 : 0.2 }}
                  role="dialog"
                  aria-modal="true"
                  aria-label="VestHub AI Insights"
                  className="vh-panel flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden shadow-2xl"
               >
                  {/* Sticky Header: stacked on phone, side-by-side on desktop */}
                  <div className="border-line flex shrink-0 flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                     <div className="flex min-w-0 items-center gap-2.5">
                        <div className="bg-brand/12 text-brand border-brand/30 flex size-10 shrink-0 items-center justify-center rounded-xl border">
                           <Sparkles size={18} />
                        </div>
                        <div className="min-w-0">
                           <h2 className="vh-heading truncate text-lg sm:text-xl">
                              VestHub AI Insights
                           </h2>
                           <p className="text-muted truncate text-xs">
                              Anonymized portfolio analysis
                           </p>
                        </div>
                     </div>

                     <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                        <div
                           className="border-line bg-surface-raised/80 flex items-center rounded-xl border p-0.5 text-[11px] font-semibold"
                           aria-label="Adjust AI text size"
                        >
                           <Tooltip label="Decrease text size" side="bottom">
                              <button
                                 type="button"
                                 disabled={fontStep === 0}
                                 onClick={() => updateFontStep(-1)}
                                 aria-label="Decrease text size"
                                 className="text-muted hover:text-light rounded-lg px-2 py-1 transition-colors disabled:opacity-35"
                              >
                                 A-
                              </button>
                           </Tooltip>
                           <Tooltip label="Increase text size" side="bottom">
                              <button
                                 type="button"
                                 disabled={fontStep === FONT_STEPS.length - 1}
                                 onClick={() => updateFontStep(1)}
                                 aria-label="Increase text size"
                                 className="text-muted hover:text-light rounded-lg px-2 py-1 transition-colors disabled:opacity-35"
                              >
                                 A+
                              </button>
                           </Tooltip>
                        </div>
                        <div className="border-line bg-surface-raised/80 mr-1 flex items-center rounded-xl border p-0.5 text-[11px] font-medium">
                           {[
                              ["hinglish", "Hinglish"],
                              ["en", "EN"],
                           ].map(([code, label]) => (
                              <button
                                 key={code}
                                 type="button"
                                 onClick={() => {
                                    if (language === code) return;
                                    setRawText("");
                                    setLanguage(code);
                                 }}
                                 className={
                                    "rounded-lg px-2.5 py-1 transition-colors " +
                                    (language === code
                                       ? "bg-brand/15 text-brand font-semibold"
                                       : "text-muted hover:text-light")
                                 }
                              >
                                 {label}
                              </button>
                           ))}
                        </div>
                        {speechSupported && hasAnyContent && !streaming && (
                           <Tooltip
                              label={isSpeaking ? "Stop reading" : "Listen"}
                              side="bottom"
                           >
                              <button
                                 type="button"
                                 onClick={() =>
                                    isSpeaking
                                       ? stopSpeech()
                                       : speak(speechText, { language })
                                 }
                                 aria-label={
                                    isSpeaking ? "Stop reading" : "Listen"
                                 }
                                 className={
                                    "grid size-8 place-items-center rounded-xl border transition-colors " +
                                    (isSpeaking
                                       ? "border-brand/50 bg-brand/15 text-brand"
                                       : "border-line bg-surface-raised/80 text-muted hover:text-light")
                                 }
                              >
                                 {isSpeaking ? (
                                    <Square size={12} fill="currentColor" />
                                 ) : (
                                    <Volume2 size={15} />
                                 )}
                              </button>
                           </Tooltip>
                        )}
                        <Tooltip label="Refresh AI insights" side="bottom">
                           <button
                              type="button"
                              onClick={() => {
                                 stopSpeech();
                                 loadInsight(true, language);
                              }}
                              disabled={streaming}
                              aria-label="Refresh AI insights"
                              className="border-line bg-surface-raised/80 text-muted hover:text-light grid size-8 place-items-center rounded-xl border transition-colors disabled:opacity-50"
                           >
                              <RefreshCw
                                 size={14}
                                 className={streaming ? "animate-spin" : ""}
                              />
                           </button>
                        </Tooltip>
                        <Tooltip label="Close (Esc)" side="bottom">
                           <button
                              type="button"
                              onClick={onClose}
                              aria-label="Close AI insights"
                              className="border-line bg-surface-raised/80 text-muted hover:text-light grid size-8 place-items-center rounded-xl border transition-colors"
                           >
                              <X size={16} />
                           </button>
                        </Tooltip>
                     </div>
                  </div>

                  {/* Scrollable Inner Content (hidden scrollbar) */}
                  <div className="hide-scrollbar flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
                     {streaming && !hasAnyContent && (
                        <div className="space-y-3 py-2">
                           <div className="text-brand flex items-center gap-2 text-xs font-medium">
                              <Sparkles size={13} className="animate-pulse" />
                              <span>Analyzing your portfolio...</span>
                           </div>
                           <div className="bg-surface-raised/70 h-14 w-full animate-pulse rounded-xl" />
                           <div className="grid gap-3 sm:grid-cols-2">
                              <div className="bg-surface-raised/60 h-28 animate-pulse rounded-xl" />
                              <div className="bg-surface-raised/60 h-28 animate-pulse rounded-xl" />
                           </div>
                        </div>
                     )}

                     {!streaming && error && !hasAnyContent && (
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
                                    onClick={() => loadInsight(true, language)}
                                    className="vh-chip hover:text-light mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                                 >
                                    <RefreshCw size={12} /> Try again
                                 </button>
                              </div>
                           </div>
                        </div>
                     )}

                     {hasAnyContent && (
                        <>
                           {/* AI Summary Subheading / Note */}
                           {parsed.note && (
                              <div className="border-brand/25 bg-brand/6 rounded-2xl border px-4 py-3">
                                 <p
                                    className={`text-light leading-relaxed font-medium ${fontClasses.note}`}
                                 >
                                    {parsed.note}
                                 </p>
                              </div>
                           )}

                           {/* Strengths & Watchouts */}
                           {(parsed.strengths.length > 0 ||
                              parsed.watchouts.length > 0) && (
                              <div className="grid gap-3 sm:grid-cols-2">
                                 <div className="border-line bg-surface-raised/40 rounded-2xl border p-4">
                                    <p
                                       className={`text-positive flex items-center gap-1.5 font-semibold tracking-wide uppercase ${fontClasses.heading}`}
                                    >
                                       <CheckCircle2 size={14} /> Strengths
                                    </p>
                                    <ul
                                       className={`text-light/90 mt-2.5 space-y-2 leading-relaxed ${fontClasses.body}`}
                                    >
                                       {parsed.strengths.map((item, idx) => (
                                          <li key={idx} className="flex gap-2">
                                             <span className="text-positive">
                                                •
                                             </span>
                                             <span>{item}</span>
                                          </li>
                                       ))}
                                    </ul>
                                 </div>

                                 <div className="border-line bg-surface-raised/40 rounded-2xl border p-4">
                                    <p
                                       className={`text-negative flex items-center gap-1.5 font-semibold tracking-wide uppercase ${fontClasses.heading}`}
                                    >
                                       <AlertTriangle size={14} /> Watchouts
                                    </p>
                                    <ul
                                       className={`text-light/90 mt-2.5 space-y-2 leading-relaxed ${fontClasses.body}`}
                                    >
                                       {parsed.watchouts.map((item, idx) => (
                                          <li key={idx} className="flex gap-2">
                                             <span className="text-negative">
                                                •
                                             </span>
                                             <span>{item}</span>
                                          </li>
                                       ))}
                                    </ul>
                                 </div>
                              </div>
                           )}

                           {/* Suggested Tips */}
                           {parsed.tips.length > 0 && (
                              <div className="border-line bg-surface-raised/40 rounded-2xl border p-4">
                                 <p
                                    className={`text-brand flex items-center gap-1.5 font-semibold tracking-wide uppercase ${fontClasses.heading}`}
                                 >
                                    <Lightbulb size={14} /> Suggested Tips
                                 </p>
                                 <ul
                                    className={`text-light/90 mt-2.5 space-y-2 leading-relaxed ${fontClasses.body}`}
                                 >
                                    {parsed.tips.map((item, idx) => (
                                       <li key={idx} className="flex gap-2">
                                          <span className="text-brand font-semibold">
                                             {idx + 1}.
                                          </span>
                                          <span>{item}</span>
                                       </li>
                                    ))}
                                 </ul>
                              </div>
                           )}

                           {streaming && (
                              <p className="text-brand flex items-center gap-1.5 text-[11px] font-medium">
                                 <span className="bg-brand inline-block size-1.5 animate-ping rounded-full" />
                                 Streaming insights...
                              </p>
                           )}
                        </>
                     )}
                  </div>

                  {/* Sticky Footer */}
                  <div className="border-line text-muted flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t px-5 py-3 text-[11px] sm:px-6">
                     <span className="min-w-0 flex-1">
                        Educational &amp; informational only — not
                        SEBI-registered investment advice.
                     </span>
                     <div className="flex shrink-0 items-center gap-2">
                        {meta?.model && (
                           <span className="border-line bg-surface-raised/70 text-light/85 rounded-md border px-2 py-0.5 font-medium">
                              {formatModelTier(meta.model)}
                              {meta.cache === "lambda-hit" ? " • Cached" : ""}
                           </span>
                        )}
                        {onAskFollowUp && (
                           <button
                              type="button"
                              onClick={() => onAskFollowUp(language)}
                              className="vh-chip border-brand/35 bg-brand/10 text-brand hover:bg-brand/18 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold transition-colors"
                           >
                              <MessageSquare size={12} />
                              <span>Ask Follow-up</span>
                           </button>
                        )}
                     </div>
                  </div>
               </motion.div>
            </motion.div>
         )}
      </AnimatePresence>
   );
};

export default PortfolioAiModal;
