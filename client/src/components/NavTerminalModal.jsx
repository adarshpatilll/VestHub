import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
   createChart,
   CandlestickSeries,
   AreaSeries,
   ColorType,
   CrosshairMode,
} from "lightweight-charts";
import {
   X,
   TrendingUp,
   TrendingDown,
   MousePointer2,
   Ruler,
   Magnet,
   RotateCcw,
   CandlestickChart,
   LineChart,
   Loader2,
   Sparkles,
   Square,
   Volume2,
} from "lucide-react";
import { useTheme } from "../context/useTheme";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { useSpeechReader } from "../hooks/useSpeechReader";
import {
   formatModelTier,
   parseTrendMarkdown,
   streamFundTrendInsight,
} from "../lib/aiInsights";
import {
   fetchExtendedNavHistory,
   getPeriodPerformance,
} from "../lib/periodReturns";

const TIMEFRAME_DAYS = {
   "1M": 40,
   "3M": 105,
   "1Y": 380,
};

const AI_FONT_STEPS = ["text-[11px]", "text-xs", "text-sm"];
const AI_FONT_STORAGE_KEY = "vh_ai_font_step";

/**
 * Normalizes a date string to "YYYY-MM-DD" required by lightweight-charts.
 * Example: "18-Dec-2026" -> "2026-12-18", "2026-12-18" -> "2026-12-18".
 */
const toIsoNavDate = (value) => {
   if (typeof value !== "string") return null;
   const trimmed = value.trim();
   if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

   const amfiMatch = /^(\d{1,2})[-\s]([A-Za-z]{3})[-\s](\d{4})$/.exec(trimmed);
   if (!amfiMatch) return null;

   const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
   ];
   const month = months.findIndex(
      (name) => name.toLowerCase() === amfiMatch[2].toLowerCase(),
   );
   if (month < 0) return null;

   const date = new Date(
      Date.UTC(Number(amfiMatch[3]), month, Number(amfiMatch[1])),
   );
   return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
};

/**
 * Fallback cutoff date when `getPeriodPerformance(fund, timeframe)` has no referenceDate.
 * Uses calendar-month clamping (e.g. "2026-03-31" -> "2026-02-28").
 */
const getCutoffIso = (latestIsoDate, timeframe) => {
   const monthsBack = timeframe === "1Y" ? 12 : timeframe === "3M" ? 3 : 1;
   const date = new Date(`${latestIsoDate}T00:00:00.000Z`);
   const targetMonth = date.getUTCMonth() - monthsBack;
   const targetYear = date.getUTCFullYear() + Math.floor(targetMonth / 12);
   const normalizedMonth = ((targetMonth % 12) + 12) % 12;
   const lastDay = new Date(
      Date.UTC(targetYear, normalizedMonth + 1, 0),
   ).getUTCDate();
   const cutoff = new Date(
      Date.UTC(
         targetYear,
         normalizedMonth,
         Math.min(date.getUTCDate(), lastDay),
      ),
   );
   return cutoff.toISOString().slice(0, 10);
};

/**
 * Converts `fund.periodNavHistory` (+ latest `fund.nav`) into OHLC candlesticks
 * for the selected timeframe ("1M", "3M", or "1Y").
 */
const buildCandles = (fund, timeframe, referenceDate) => {
   if (!fund) return [];
   const byDate = new Map();

   for (const entry of fund.periodNavHistory || []) {
      const date = toIsoNavDate(entry?.date);
      const nav = Number(entry?.nav);
      if (date && Number.isFinite(nav) && nav > 0) {
         byDate.set(date, nav);
      }
   }

   // Merge latest NAV in case today's NAV is newer than the cached history array.
   const latestDate = toIsoNavDate(fund.navDate);
   const latestNav = Number(fund.nav);
   if (latestDate && Number.isFinite(latestNav) && latestNav > 0) {
      byDate.set(latestDate, latestNav);
   }

   const sorted = [...byDate.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([time, nav]) => ({ time, nav }));

   if (sorted.length === 0) return [];

   const cutoff =
      referenceDate || getCutoffIso(sorted[sorted.length - 1].time, timeframe);
   const cutoffIndex = sorted.findIndex((point) => point.time >= cutoff);
   const windowStart = cutoffIndex > 0 ? cutoffIndex : 0;

   return sorted.slice(windowStart).map((point, index) => {
      const globalIndex = windowStart + index;
      const open = globalIndex > 0 ? sorted[globalIndex - 1].nav : point.nav;
      const close = point.nav;
      return {
         time: point.time,
         open,
         high: Math.max(open, close),
         low: Math.min(open, close),
         close,
      };
   });
};

// Lightweight custom tooltip (desktop hover/focus only, hidden on touch screens).
const Tooltip = ({ label, position = "right", children }) => {
   const posClass =
      position === "right"
         ? "left-full top-1/2 ml-2.5 -translate-y-1/2"
         : position === "bottom-end"
           ? "right-0 top-full mt-2"
           : "left-1/2 top-full mt-2 -translate-x-1/2";

   return (
      <div className="group relative inline-flex">
         {children}
         <span
            role="tooltip"
            className={
               "border-line bg-surface/95 text-light pointer-events-none absolute z-30 hidden rounded-lg border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap opacity-0 shadow-lg backdrop-blur-xs transition-all duration-150 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100 sm:block " +
               posClass
            }
         >
            {label}
         </span>
      </div>
   );
};

// Formats per-unit NAV to 2 decimal places.
const formatNav = (value) =>
   Number.isFinite(Number(value))
      ? "₹" +
        Number(value).toLocaleString("en-IN", {
           minimumFractionDigits: 2,
           maximumFractionDigits: 2,
        })
      : "—";

// Formats portfolio rupee value (nav * units) to 2 decimal places.
const formatMoney = (value) =>
   Number.isFinite(Number(value))
      ? "₹" +
        Number(value).toLocaleString("en-IN", {
           minimumFractionDigits: 2,
           maximumFractionDigits: 2,
        })
      : "—";

/**
 * TradingView-style NAV Terminal Modal (1M / 3M / 1Y).
 * Features:
 * - Candlestick (default) & Line/Area chart toggle
 * - Lazy-loaded 3M & 1Y history via MyNAV (/api/history -> mfapi.in)
 * - Live NAV, Current Price, and Return % on crosshair hover
 * - Side toolbar: Cursor, TradingView-style Measure Tool, Magnet toggle, Chart Type toggle, Reset Zoom
 */
const NavTerminalModal = ({ fund, onClose }) => {
   const { theme } = useTheme();
   const reduceMotion = usePrefersReducedMotion();
   useBodyScrollLock(Boolean(fund));
   const containerRef = useRef(null);
   const chartRef = useRef(null);
   const seriesRef = useRef(null);

   const [timeframe, setTimeframe] = useState("1M"); // "1M" | "3M" | "1Y"
   const [chartType, setChartType] = useState("candlestick"); // "candlestick" | "line"
   const [extendedHistoryByTf, setExtendedHistoryByTf] = useState({});
   const [historyLoading, setHistoryLoading] = useState(false);

   const [aiOpen, setAiOpen] = useState(false);
   const [aiLoading, setAiLoading] = useState(false);
   const [aiError, setAiError] = useState("");
   const [aiRawText, setAiRawText] = useState("");
   const [aiMeta, setAiMeta] = useState(null);
   const [aiLanguage, setAiLanguage] = useState("hinglish");
   const {
      isSupported: speechSupported,
      isSpeaking,
      speak,
      stop: stopSpeech,
   } = useSpeechReader();
   const [aiFontStep, setAiFontStep] = useState(() => {
      try {
         const saved = Number(window.localStorage.getItem(AI_FONT_STORAGE_KEY));
         return saved >= 0 && saved < AI_FONT_STEPS.length ? saved : 1;
      } catch {
         return 1;
      }
   });
   const aiAbortRef = useRef(null);
   const aiCardRef = useRef(null);

   const updateAiFontStep = (delta) => {
      setAiFontStep((prev) => {
         const next = Math.max(
            0,
            Math.min(AI_FONT_STEPS.length - 1, prev + delta),
         );
         try {
            window.localStorage.setItem(AI_FONT_STORAGE_KEY, String(next));
         } catch {
            // Ignore storage errors
         }
         return next;
      });
   };

   const [hoveredCandle, setHoveredCandle] = useState(null);
   const [activeTool, setActiveTool] = useState("cursor"); // "cursor" | "measure"
   const [magnetEnabled, setMagnetEnabled] = useState(false);
   const [measurePoints, setMeasurePoints] = useState({
      start: null,
      end: null,
   });
   const [measureBox, setMeasureBox] = useState(null);

   const activeToolRef = useRef(activeTool);
   activeToolRef.current = activeTool;
   const magnetEnabledRef = useRef(magnetEnabled);
   magnetEnabledRef.current = magnetEnabled;

   // Reset transient state whenever a different fund is opened.
   useEffect(() => {
      setTimeframe("1M");
      setChartType("candlestick");
      setExtendedHistoryByTf({});
      setHistoryLoading(false);
      setHoveredCandle(null);
      setMeasurePoints({ start: null, end: null });
      setMeasureBox(null);
      setActiveTool("cursor");
      setAiOpen(false);
      setAiRawText("");
      setAiMeta(null);
      setAiError("");
      aiAbortRef.current?.abort();
      stopSpeech();
   }, [fund, stopSpeech]);

   // Reset AI trend card when timeframe switches so stale timeframe insight isn't shown.
   useEffect(() => {
      setAiOpen(false);
      setAiRawText("");
      setAiMeta(null);
      setAiError("");
      aiAbortRef.current?.abort();
      stopSpeech();
   }, [timeframe, stopSpeech]);

   // Lazily fetch 3M / 1Y history when user switches away from 1M.
   useEffect(() => {
      if (!fund?.amfiCode || timeframe === "1M") {
         setHistoryLoading(false);
         return;
      }

      if (extendedHistoryByTf[timeframe]?.length) {
         setHistoryLoading(false);
         return;
      }

      let cancelled = false;
      setHistoryLoading(true);

      fetchExtendedNavHistory(fund.amfiCode, TIMEFRAME_DAYS[timeframe])
         .then((history) => {
            if (!cancelled && Array.isArray(history) && history.length > 0) {
               setExtendedHistoryByTf((prev) => ({
                  ...prev,
                  [timeframe]: history,
               }));
            }
         })
         .catch((err) => {
            console.warn(`Failed to load ${timeframe} NAV history:`, err);
         })
         .finally(() => {
            if (!cancelled) setHistoryLoading(false);
         });

      return () => {
         cancelled = true;
      };
   }, [fund?.amfiCode, timeframe, extendedHistoryByTf]);

   const effectiveFund = useMemo(() => {
      if (!fund) return null;
      const tfHistory = extendedHistoryByTf[timeframe];
      if (timeframe !== "1M" && tfHistory?.length) {
         return { ...fund, periodNavHistory: tfHistory };
      }
      return fund;
   }, [fund, timeframe, extendedHistoryByTf]);

   const perfPeriod = useMemo(
      () => getPeriodPerformance(effectiveFund, timeframe),
      [effectiveFund, timeframe],
   );

   const candleData = useMemo(
      () => buildCandles(effectiveFund, timeframe, perfPeriod?.referenceDate),
      [effectiveFund, timeframe, perfPeriod?.referenceDate],
   );

   const candleIndexByTime = useMemo(
      () => new Map(candleData.map((candle, idx) => [candle.time, idx])),
      [candleData],
   );

   const units = Number(fund?.units);
   const hasUnits = Number.isFinite(units) && units > 0;

   const stats = useMemo(() => {
      if (candleData.length === 0) return null;
      const first = candleData[0];
      const last = candleData[candleData.length - 1];
      let high = -Infinity;
      let low = Infinity;
      for (const candle of candleData) {
         if (candle.high > high) high = candle.high;
         if (candle.low < low) low = candle.low;
      }
      const baseNav = perfPeriod?.referenceNav ?? first.close;
      const change = last.close - baseNav;
      const changePercent =
         perfPeriod?.percent ?? (baseNav > 0 ? (change / baseNav) * 100 : 0);
      return { first, last, high, low, baseNav, change, changePercent };
   }, [candleData, perfPeriod]);

   const aiInsight = useMemo(() => parseTrendMarkdown(aiRawText), [aiRawText]);
   const aiSpeechText = useMemo(() => {
      if (!aiRawText) return "";
      const parts = [];
      if (aiInsight.trendSentiment) {
         parts.push(`Trend sentiment: ${aiInsight.trendSentiment}`);
      }
      if (aiInsight.headline) parts.push(aiInsight.headline);
      if (aiInsight.summary) parts.push(aiInsight.summary);
      if (aiInsight.volatilityNote) {
         parts.push(`Range note: ${aiInsight.volatilityNote}`);
      }
      if (aiInsight.keyObservations.length) {
         parts.push(
            `Key observations. ${aiInsight.keyObservations.join(". ")}`,
         );
      }
      return parts.join(". ");
   }, [aiRawText, aiInsight]);

   // Jump smoothly once when the AI summary opens, then follow streamed lines without jitter.
   useEffect(() => {
      if (!aiOpen) return;
      const frame = window.requestAnimationFrame(() => {
         aiCardRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "end",
         });
      });
      return () => window.cancelAnimationFrame(frame);
   }, [aiOpen]);

   useEffect(() => {
      if (!aiOpen || !aiLoading || !aiRawText) return;
      const frame = window.requestAnimationFrame(() => {
         aiCardRef.current?.scrollIntoView({
            behavior: "auto",
            block: "end",
         });
      });
      return () => window.cancelAnimationFrame(frame);
   }, [aiOpen, aiLoading, aiRawText]);

   const loadTrendInsight = async (targetLang = aiLanguage) => {
      if (!stats) return;
      aiAbortRef.current?.abort();
      const controller = new AbortController();
      aiAbortRef.current = controller;

      setAiLoading(true);
      setAiError("");
      setAiRawText("");
      setAiMeta(null);
      try {
         const res = await streamFundTrendInsight(
            {
               schemeName: fund?.schemeName,
               category: fund?.category,
               timeframe,
               latestNav: stats.last?.close ?? fund?.nav,
               periodReturnPct: stats.changePercent,
               lowNav: stats.low,
               highNav: stats.high,
               points: candleData,
            },
            {
               language: targetLang,
               signal: controller.signal,
               onChunk: (text, chunkMeta) => {
                  setAiRawText(text);
                  if (chunkMeta && Object.keys(chunkMeta).length > 0) {
                     setAiMeta(chunkMeta);
                  }
               },
            },
         );
         setAiRawText(res.rawText);
         setAiMeta(res.meta);
      } catch (err) {
         if (err?.name === "AbortError") return;
         setAiError(
            err?.message || "AI trend explanation is temporarily unavailable.",
         );
      } finally {
         if (aiAbortRef.current === controller) {
            setAiLoading(false);
         }
      }
   };

   // Escape key exits Measure mode first; pressing Escape again closes the modal.
   useEffect(() => {
      if (!fund) return;
      const onKeyDown = (event) => {
         if (event.key === "Escape") {
            if (activeToolRef.current === "measure") {
               setActiveTool("cursor");
               setMeasurePoints({ start: null, end: null });
            } else {
               onClose?.();
            }
         }
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
   }, [fund, onClose]);

   const measurement = useMemo(() => {
      if (!measurePoints.start) return null;
      const target =
         measurePoints.end ||
         (activeTool === "measure" && hoveredCandle
            ? { time: hoveredCandle.time, close: hoveredCandle.close }
            : null);
      if (!target) return null;

      const startIdx = candleIndexByTime.get(measurePoints.start.time) ?? 0;
      const endIdx = candleIndexByTime.get(target.time) ?? startIdx;
      const [from, to] =
         startIdx <= endIdx
            ? [measurePoints.start, target]
            : [target, measurePoints.start];
      const bars = Math.abs(endIdx - startIdx);
      const days = Math.round(
         (new Date(`${to.time}T00:00:00.000Z`).getTime() -
            new Date(`${from.time}T00:00:00.000Z`).getTime()) /
            86_400_000,
      );
      const navDiff = to.close - from.close;
      const pctDiff = from.close > 0 ? (navDiff / from.close) * 100 : 0;

      return {
         start: measurePoints.start,
         end: target,
         from,
         to,
         bars,
         days,
         navDiff,
         pctDiff,
         isPreview: !measurePoints.end,
      };
   }, [measurePoints, activeTool, hoveredCandle, candleIndexByTime]);

   const syncMeasureBox = useCallback(() => {
      const chart = chartRef.current;
      const series = seriesRef.current;
      if (!chart || !series || !measurement) {
         setMeasureBox(null);
         return;
      }

      const x1 = chart.timeScale().timeToCoordinate(measurement.start.time);
      const x2 = chart.timeScale().timeToCoordinate(measurement.end.time);
      const y1 = series.priceToCoordinate(measurement.start.close);
      const y2 = series.priceToCoordinate(measurement.end.close);

      if (x1 === null || x2 === null || y1 === null || y2 === null) {
         setMeasureBox(null);
         return;
      }

      const left = Math.min(x1, x2);
      const top = Math.min(y1, y2);
      const width = Math.max(2, Math.abs(x2 - x1));
      const height = Math.max(2, Math.abs(y2 - y1));

      setMeasureBox({ left, top, width, height, x1, y1, x2, y2 });
   }, [measurement]);

   useEffect(() => {
      syncMeasureBox();
   }, [syncMeasureBox]);

   const isPositive = (stats?.change ?? 0) >= 0;

   // Initializes chart instance and switches between CandlestickSeries and AreaSeries.
   useEffect(() => {
      const container = containerRef.current;
      if (!fund || !container || candleData.length === 0) return;

      const isLight = theme === "light";

      const chart = createChart(container, {
         layout: {
            background: {
               type: ColorType.Solid,
               color: isLight ? "#ffffff" : "#0b1016",
            },
            textColor: isLight ? "#475569" : "#94a3b8",
            fontFamily: "inherit",
         },
         grid: {
            vertLines: {
               color: isLight
                  ? "rgba(15, 23, 42, 0.06)"
                  : "rgba(148, 163, 184, 0.08)",
            },
            horzLines: {
               color: isLight
                  ? "rgba(15, 23, 42, 0.06)"
                  : "rgba(148, 163, 184, 0.08)",
            },
         },
         rightPriceScale: {
            borderColor: isLight
               ? "rgba(15, 23, 42, 0.12)"
               : "rgba(148, 163, 184, 0.16)",
         },
         timeScale: {
            borderColor: isLight
               ? "rgba(15, 23, 42, 0.12)"
               : "rgba(148, 163, 184, 0.16)",
            timeVisible: false,
         },
         crosshair: {
            mode: magnetEnabledRef.current
               ? CrosshairMode.Magnet
               : CrosshairMode.Normal,
            vertLine: {
               labelBackgroundColor: isLight ? "#0f172a" : "#1e293b",
            },
            horzLine: {
               labelBackgroundColor: isLight ? "#0f172a" : "#1e293b",
            },
         },
         width: container.clientWidth,
         height: 340,
      });

      const series =
         chartType === "line"
            ? chart.addSeries(AreaSeries, {
                 lineColor: isPositive ? "#10b981" : "#f43f5e",
                 topColor: isPositive
                    ? "rgba(16, 185, 129, 0.30)"
                    : "rgba(244, 63, 94, 0.30)",
                 bottomColor: isPositive
                    ? "rgba(16, 185, 129, 0.02)"
                    : "rgba(244, 63, 94, 0.02)",
                 lineWidth: 2,
                 priceFormat: {
                    type: "price",
                    precision: 2,
                    minMove: 0.01,
                 },
              })
            : chart.addSeries(CandlestickSeries, {
                 upColor: "#10b981",
                 downColor: "#f43f5e",
                 borderVisible: false,
                 wickUpColor: "#10b981",
                 wickDownColor: "#f43f5e",
                 priceFormat: {
                    type: "price",
                    precision: 2,
                    minMove: 0.01,
                 },
              });

      if (chartType === "line") {
         series.setData(
            candleData.map((candle) => ({
               time: candle.time,
               value: candle.close,
            })),
         );
      } else {
         series.setData(candleData);
      }

      chart.timeScale().fitContent();

      chartRef.current = chart;
      seriesRef.current = series;

      const extractNavPoint = (param) => {
         if (!param?.time) return null;
         const time = String(param.time);
         const fallbackIdx = candleIndexByTime.get(time);
         const fallbackCandle =
            fallbackIdx !== undefined ? candleData[fallbackIdx] : null;
         const point = param.seriesData?.get(series);

         if (point && typeof point.close === "number") {
            return {
               time,
               open:
                  typeof point.open === "number"
                     ? point.open
                     : (fallbackCandle?.open ?? point.close),
               close: point.close,
            };
         }
         if (point && typeof point.value === "number") {
            return {
               time,
               open: fallbackCandle?.open ?? point.value,
               close: point.value,
            };
         }
         return fallbackCandle
            ? { time, open: fallbackCandle.open, close: fallbackCandle.close }
            : null;
      };

      const handleCrosshairMove = (param) => {
         setHoveredCandle(extractNavPoint(param));
      };

      const handleChartClick = (param) => {
         if (activeToolRef.current !== "measure") return;
         const candle = extractNavPoint(param);
         if (!candle) return;

         setMeasurePoints((prev) => {
            if (!prev.start || (prev.start && prev.end)) {
               return { start: candle, end: null };
            }
            return { start: prev.start, end: candle };
         });
      };

      chart.subscribeCrosshairMove(handleCrosshairMove);
      chart.subscribeClick(handleChartClick);

      const observer = new ResizeObserver((entries) => {
         const width = entries[0]?.contentRect?.width;
         if (width && width > 0) {
            chart.applyOptions({ width: Math.floor(width) });
         }
      });
      observer.observe(container);

      return () => {
         observer.disconnect();
         chart.unsubscribeCrosshairMove(handleCrosshairMove);
         chart.unsubscribeClick(handleChartClick);
         seriesRef.current = null;
         chartRef.current = null;
         chart.remove();
      };
   }, [fund, candleData, candleIndexByTime, theme, chartType, isPositive]);

   // Keep measure box aligned when user pans or zooms the chart.
   useEffect(() => {
      const chart = chartRef.current;
      if (!chart) return;
      const timeScale = chart.timeScale();
      timeScale.subscribeVisibleLogicalRangeChange(syncMeasureBox);
      return () => {
         timeScale.unsubscribeVisibleLogicalRangeChange(syncMeasureBox);
      };
   }, [syncMeasureBox]);

   // Toggle Magnet mode live without recreating the chart canvas.
   useEffect(() => {
      if (!chartRef.current) return;
      chartRef.current.applyOptions({
         crosshair: {
            mode: magnetEnabled ? CrosshairMode.Magnet : CrosshairMode.Normal,
         },
      });
   }, [magnetEnabled]);

   if (!fund) return null;

   const activeCandle = hoveredCandle || stats?.last;
   const activeNav = activeCandle?.close;
   const activeCurrentValue =
      hasUnits && Number.isFinite(activeNav) ? activeNav * units : null;
   const activeChangePercent =
      hoveredCandle && hoveredCandle.open > 0
         ? ((hoveredCandle.close - hoveredCandle.open) / hoveredCandle.open) *
           100
         : (stats?.changePercent ?? 0);
   const activeBadgeLabel = hoveredCandle ? "1D" : timeframe;
   const activePositive = activeChangePercent >= 0;

   const handleResetView = () => {
      chartRef.current?.timeScale().fitContent();
      syncMeasureBox();
   };

   const handleSelectTool = (tool) => {
      setActiveTool(tool);
      if (tool !== "measure") {
         setMeasurePoints({ start: null, end: null });
      }
   };

   const handleTimeframeChange = (tf) => {
      if (tf === timeframe) return;
      setTimeframe(tf);
      setHoveredCandle(null);
      setMeasurePoints({ start: null, end: null });
   };

   const measurePositive = (measurement?.navDiff ?? 0) >= 0;

   return (
      <motion.div
         initial={reduceMotion ? false : { opacity: 0 }}
         animate={{ opacity: 1 }}
         exit={reduceMotion ? undefined : { opacity: 0 }}
         transition={{ duration: reduceMotion ? 0 : 0.18 }}
         className="fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/75 p-3 backdrop-blur-sm sm:p-4"
      >
         <motion.div
            initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, scale: 0.96, y: 10 }}
            transition={{
               duration: reduceMotion ? 0 : 0.22,
               ease: [0.22, 1, 0.36, 1],
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="nav-terminal-title"
            className="vh-panel relative max-h-[92vh] w-full max-w-4xl overflow-x-hidden overflow-y-auto shadow-2xl [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
         >
            {/* Sticky Header */}
            <div className="border-line bg-surface/95 sticky top-0 z-20 flex items-start justify-between gap-3 border-b px-4 pt-4 pb-3 backdrop-blur-md sm:px-6 sm:pt-5 sm:pb-4">
               <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                     <span className="bg-brand/10 text-brand rounded-lg px-2.5 py-0.5 text-xs font-medium capitalize">
                        {fund.category || "Fund"}
                     </span>
                     {fund.amfiCode && (
                        <span className="text-muted text-xs tabular-nums">
                           AMFI #{fund.amfiCode}
                        </span>
                     )}
                  </div>
                  <h2
                     id="nav-terminal-title"
                     className="text-light mt-1.5 text-base font-semibold [overflow-wrap:anywhere] sm:text-lg"
                  >
                     {fund.schemeName || "Unnamed fund"}
                  </h2>
               </div>
               <Tooltip label="Close (Esc)" position="bottom-end">
                  <button
                     type="button"
                     onClick={onClose}
                     aria-label="Close NAV terminal"
                     className="border-vh-border text-muted hover:text-light flex shrink-0 items-center justify-center rounded-[10px] border bg-[var(--vh-raised)] p-2 whitespace-nowrap transition-colors"
                  >
                     <X size={17} />
                  </button>
               </Tooltip>
            </div>

            <div className="p-4 pt-3 sm:p-6 sm:pt-4">
               {/* Price & Timeframe Strip */}
               {stats && (
                  <div className="border-line flex flex-wrap items-end justify-between gap-4 border-b pb-4">
                     <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(250px,auto)_minmax(180px,auto)] sm:items-end sm:gap-7">
                        <div className="min-w-0">
                           <p className="text-muted text-xs">
                              {hoveredCandle
                                 ? `NAV on ${activeCandle.time}`
                                 : `Latest NAV (${activeCandle?.time || "—"})`}
                           </p>
                           <div className="mt-1 flex flex-wrap items-baseline gap-2">
                              <span className="text-light text-xl font-semibold tabular-nums sm:text-2xl">
                                 {formatNav(activeNav)}
                              </span>
                              <span
                                 className={
                                    "inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold tabular-nums " +
                                    (activePositive
                                       ? "bg-positive/12 text-positive"
                                       : "bg-negative/12 text-negative")
                                 }
                              >
                                 {activePositive ? (
                                    <TrendingUp size={13} />
                                 ) : (
                                    <TrendingDown size={13} />
                                 )}
                                 {activePositive ? "+" : ""}
                                 {activeChangePercent.toFixed(2)}% (
                                 {activeBadgeLabel})
                              </span>
                           </div>
                        </div>

                        {hasUnits && (
                           <div>
                              <p className="text-muted text-xs">
                                 {hoveredCandle
                                    ? `Current price (${activeCandle.time})`
                                    : `Current price (${activeCandle?.time || "—"})`}
                              </p>
                              <p className="text-light mt-1 text-xl font-semibold tabular-nums sm:text-2xl">
                                 {formatMoney(activeCurrentValue)}
                              </p>
                           </div>
                        )}
                     </div>

                     {/* Timeframe Selector (1M / 3M / 1Y) + AI Explain */}
                     <div className="flex flex-wrap items-center gap-1.5">
                        {stats && (
                           <button
                              type="button"
                              disabled={historyLoading}
                              onClick={() => {
                                 const nextOpen = !aiOpen;
                                 setAiOpen(nextOpen);
                                 if (nextOpen) {
                                    loadTrendInsight(aiLanguage);
                                 } else {
                                    aiAbortRef.current?.abort();
                                    setAiLoading(false);
                                 }
                              }}
                              className={
                                 "mr-1 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50 " +
                                 (aiOpen
                                    ? "border-brand/50 bg-brand/15 text-brand"
                                    : "border-line bg-surface-raised/80 text-muted hover:border-brand/40 hover:text-light")
                              }
                           >
                              <Sparkles size={12} />
                              <span>Explain</span>
                           </button>
                        )}
                        {[
                           ["1M", "Last 1 month"],
                           ["3M", "Last 3 months"],
                           ["1Y", "Last 1 year"],
                        ].map(([tf, tip]) => {
                           const active = timeframe === tf;
                           return (
                              <Tooltip key={tf} label={tip} position="bottom">
                                 <button
                                    type="button"
                                    onClick={() => handleTimeframeChange(tf)}
                                    className={
                                       "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors " +
                                       (active
                                          ? "bg-brand text-dark"
                                          : "border-line text-muted hover:border-brand/40 hover:text-light border")
                                    }
                                 >
                                    {tf}
                                 </button>
                              </Tooltip>
                           );
                        })}
                     </div>
                  </div>
               )}

               {/* Terminal Body: Side Toolbar + Chart */}
               <div className="border-line mt-4 flex flex-col overflow-hidden rounded-xl border sm:flex-row">
                  {/* TradingView-style Side Toolbar */}
                  <aside
                     aria-label="Chart tools"
                     className="border-line bg-surface-raised/60 flex shrink-0 flex-row items-center gap-1.5 border-b p-1.5 sm:w-12 sm:flex-col sm:border-r sm:border-b-0 sm:py-2"
                  >
                     <Tooltip label="Crosshair cursor">
                        <button
                           type="button"
                           onClick={() => handleSelectTool("cursor")}
                           aria-label="Crosshair cursor"
                           aria-pressed={activeTool === "cursor"}
                           className={
                              "grid size-8 place-items-center rounded-lg transition-colors " +
                              (activeTool === "cursor"
                                 ? "bg-brand text-dark"
                                 : "text-muted hover:bg-surface-raised hover:text-light")
                           }
                        >
                           <MousePointer2 size={15} />
                        </button>
                     </Tooltip>

                     <Tooltip label="Measure (click A & B)">
                        <button
                           type="button"
                           onClick={() =>
                              handleSelectTool(
                                 activeTool === "measure"
                                    ? "cursor"
                                    : "measure",
                              )
                           }
                           aria-label="Measure tool"
                           aria-pressed={activeTool === "measure"}
                           className={
                              "grid size-8 place-items-center rounded-lg transition-colors " +
                              (activeTool === "measure"
                                 ? "bg-brand text-dark"
                                 : "text-muted hover:bg-surface-raised hover:text-light")
                           }
                        >
                           <Ruler size={15} />
                        </button>
                     </Tooltip>

                     <Tooltip
                        label={
                           magnetEnabled
                              ? "Magnet ON (snaps to candle)"
                              : "Magnet OFF (free crosshair)"
                        }
                     >
                        <button
                           type="button"
                           onClick={() => setMagnetEnabled((prev) => !prev)}
                           aria-label="Toggle magnet mode"
                           aria-pressed={magnetEnabled}
                           className={
                              "grid size-8 place-items-center rounded-lg transition-colors " +
                              (magnetEnabled
                                 ? "bg-brand/20 text-brand border-brand/40 border"
                                 : "text-muted hover:bg-surface-raised hover:text-light")
                           }
                        >
                           <Magnet size={15} />
                        </button>
                     </Tooltip>

                     <div className="bg-line mx-0.5 h-5 w-px sm:mx-0 sm:my-1 sm:h-px sm:w-6" />

                     <Tooltip
                        label={
                           chartType === "candlestick"
                              ? "Switch to Line chart"
                              : "Switch to Candlestick chart"
                        }
                     >
                        <button
                           type="button"
                           onClick={() =>
                              setChartType((prev) =>
                                 prev === "candlestick"
                                    ? "line"
                                    : "candlestick",
                              )
                           }
                           aria-label="Switch chart type"
                           aria-pressed={chartType === "line"}
                           className="text-muted hover:bg-surface-raised hover:text-light grid size-8 place-items-center rounded-lg transition-colors"
                        >
                           {chartType === "candlestick" ? (
                              <LineChart size={15} />
                           ) : (
                              <CandlestickChart size={15} />
                           )}
                        </button>
                     </Tooltip>

                     <Tooltip label={`Reset zoom (${timeframe})`}>
                        <button
                           type="button"
                           onClick={handleResetView}
                           aria-label="Reset chart zoom"
                           className="text-muted hover:bg-surface-raised hover:text-light grid size-8 place-items-center rounded-lg transition-colors"
                        >
                           <RotateCcw size={15} />
                        </button>
                     </Tooltip>
                  </aside>

                  {/* Chart Area + Loading & Measure Overlays */}
                  <div className="relative min-w-0 flex-1">
                     {historyLoading && (
                        <div className="bg-surface/70 text-light absolute inset-0 z-20 flex items-center justify-center gap-2 text-xs backdrop-blur-xs">
                           <Loader2
                              size={16}
                              className="text-brand animate-spin"
                           />
                           <span>Loading {timeframe} NAV history...</span>
                        </div>
                     )}

                     {candleData.length > 0 ? (
                        <>
                           {activeTool === "measure" && !measurement && (
                              <div className="pointer-events-none absolute top-2.5 left-3 z-10">
                                 <div className="bg-surface/90 border-brand/40 text-brand inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium backdrop-blur-xs">
                                    <Ruler size={12} />
                                    {measurePoints.start
                                       ? `Point A: ${measurePoints.start.time} — click Point B`
                                       : "Click any point to start measuring"}
                                 </div>
                              </div>
                           )}

                           {measurement && measureBox && (
                              <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
                                 <div
                                    style={{
                                       left: `${measureBox.left}px`,
                                       top: `${measureBox.top}px`,
                                       width: `${measureBox.width}px`,
                                       height: `${measureBox.height}px`,
                                    }}
                                    className={
                                       "absolute border " +
                                       (measurePositive
                                          ? "border-emerald-500/80 bg-emerald-500/18"
                                          : "border-rose-500/80 bg-rose-500/18")
                                    }
                                 />
                                 <span
                                    style={{
                                       left: `${measureBox.x1}px`,
                                       top: `${measureBox.y1}px`,
                                    }}
                                    className={
                                       "absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white " +
                                       (measurePositive
                                          ? "bg-emerald-500"
                                          : "bg-rose-500")
                                    }
                                 />
                                 <span
                                    style={{
                                       left: `${measureBox.x2}px`,
                                       top: `${measureBox.y2}px`,
                                    }}
                                    className={
                                       "absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white " +
                                       (measurePositive
                                          ? "bg-emerald-500"
                                          : "bg-rose-500")
                                    }
                                 />

                                 <div
                                    style={{
                                       left: `${Math.max(
                                          8,
                                          measureBox.left +
                                             measureBox.width / 2,
                                       )}px`,
                                       top: `${
                                          measureBox.top +
                                             measureBox.height +
                                             8 >
                                          275
                                             ? Math.max(8, measureBox.top - 52)
                                             : measureBox.top +
                                               measureBox.height +
                                               8
                                       }px`,
                                    }}
                                    className={
                                       "pointer-events-auto absolute -translate-x-1/2 rounded-lg px-3 py-1.5 text-center text-[11px] leading-snug text-white tabular-nums shadow-lg " +
                                       (measurePositive
                                          ? "bg-emerald-600/95"
                                          : "bg-rose-600/95")
                                    }
                                 >
                                    <div className="font-semibold whitespace-nowrap">
                                       {measurement.navDiff >= 0 ? "+" : "−"}
                                       {formatNav(
                                          Math.abs(measurement.navDiff),
                                       )}{" "}
                                       ({measurement.pctDiff >= 0 ? "+" : ""}
                                       {measurement.pctDiff.toFixed(2)}%)
                                       {hasUnits &&
                                          ` · ${
                                             measurement.navDiff >= 0
                                                ? "+"
                                                : "−"
                                          }${formatMoney(
                                             Math.abs(
                                                measurement.navDiff * units,
                                             ),
                                          )}`}
                                    </div>
                                    <div className="flex items-center justify-center gap-2 text-[10px] whitespace-nowrap text-white/85">
                                       <span>
                                          {measurement.bars}{" "}
                                          {measurement.bars === 1
                                             ? "bar"
                                             : "bars"}
                                          , {measurement.days}d
                                       </span>
                                       {!measurement.isPreview && (
                                          <button
                                             type="button"
                                             onClick={() =>
                                                setMeasurePoints({
                                                   start: null,
                                                   end: null,
                                                })
                                             }
                                             className="underline hover:text-white"
                                          >
                                             Clear
                                          </button>
                                       )}
                                    </div>
                                 </div>
                              </div>
                           )}

                           <div ref={containerRef} className="w-full" />
                        </>
                     ) : (
                        <div className="text-muted flex h-64 items-center justify-center text-sm">
                           Historical {timeframe} NAV data is not available for
                           this fund yet.
                        </div>
                     )}
                  </div>
               </div>

               {/* Period Stats Footer */}
               {stats && (
                  <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3 sm:text-sm">
                     <div className="border-line bg-surface-raised/60 rounded-xl border p-3">
                        <dt className="text-muted text-xs">{timeframe} Low</dt>
                        <dd className="text-light mt-1 font-medium tabular-nums">
                           {formatNav(stats.low)}
                           {hasUnits && (
                              <span className="text-muted ml-1.5 text-xs font-normal">
                                 ({formatMoney(stats.low * units)})
                              </span>
                           )}
                        </dd>
                     </div>
                     <div className="border-line bg-surface-raised/60 rounded-xl border p-3">
                        <dt className="text-muted text-xs">{timeframe} High</dt>
                        <dd className="text-light mt-1 font-medium tabular-nums">
                           {formatNav(stats.high)}
                           {hasUnits && (
                              <span className="text-muted ml-1.5 text-xs font-normal">
                                 ({formatMoney(stats.high * units)})
                              </span>
                           )}
                        </dd>
                     </div>
                     <div className="border-line bg-surface-raised/60 rounded-xl border p-3">
                        <dt className="text-muted text-xs">
                           {timeframe} Change
                        </dt>
                        <dd
                           className={
                              "mt-1 font-medium tabular-nums " +
                              (isPositive ? "vh-profit" : "vh-loss")
                           }
                        >
                           {isPositive ? "+" : "−"}
                           {formatNav(Math.abs(stats.change))}
                           {hasUnits && (
                              <span className="text-muted ml-1.5 text-xs font-normal">
                                 ({isPositive ? "+" : "−"}
                                 {formatMoney(Math.abs(stats.change * units))})
                              </span>
                           )}
                        </dd>
                     </div>
                  </dl>
               )}

               {aiOpen && (
                  <div
                     ref={aiCardRef}
                     className="border-line bg-surface-raised/50 mt-4 rounded-2xl border p-4"
                  >
                     <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-brand flex items-center gap-1.5 text-xs font-semibold">
                           <Sparkles size={13} />
                           AI {timeframe} Trend Summary
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                           {speechSupported && aiRawText && !aiLoading && (
                              <Tooltip
                                 label={isSpeaking ? "Stop reading" : "Listen"}
                                 side="top"
                              >
                                 <button
                                    type="button"
                                    onClick={() =>
                                       isSpeaking
                                          ? stopSpeech()
                                          : speak(aiSpeechText, {
                                               language: aiLanguage,
                                            })
                                    }
                                    aria-label={
                                       isSpeaking ? "Stop reading" : "Listen"
                                    }
                                    className={
                                       "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors " +
                                       (isSpeaking
                                          ? "border-brand/50 bg-brand/15 text-brand"
                                          : "border-line bg-surface/80 text-muted hover:text-light")
                                    }
                                 >
                                    {isSpeaking ? (
                                       <Square size={10} fill="currentColor" />
                                    ) : (
                                       <Volume2 size={12} />
                                    )}
                                    <span>
                                       {isSpeaking ? "Stop" : "Listen"}
                                    </span>
                                 </button>
                              </Tooltip>
                           )}
                           <div
                              className="border-line bg-surface/80 flex items-center rounded-lg border p-0.5 text-[11px] font-semibold"
                              aria-label="Adjust AI text size"
                           >
                              <Tooltip label="Decrease text size" side="top">
                                 <button
                                    type="button"
                                    disabled={aiFontStep === 0}
                                    onClick={() => updateAiFontStep(-1)}
                                    aria-label="Decrease text size"
                                    className="text-muted hover:text-light rounded-md px-1.5 py-0.5 transition-colors disabled:opacity-35"
                                 >
                                    A-
                                 </button>
                              </Tooltip>
                              <Tooltip label="Increase text size" side="top">
                                 <button
                                    type="button"
                                    disabled={
                                       aiFontStep === AI_FONT_STEPS.length - 1
                                    }
                                    onClick={() => updateAiFontStep(1)}
                                    aria-label="Increase text size"
                                    className="text-muted hover:text-light rounded-md px-1.5 py-0.5 transition-colors disabled:opacity-35"
                                 >
                                    A+
                                 </button>
                              </Tooltip>
                           </div>
                           <div className="border-line bg-surface/80 flex items-center rounded-lg border p-0.5 text-[11px] font-medium">
                              {[
                                 ["hinglish", "Hinglish"],
                                 ["en", "EN"],
                              ].map(([code, label]) => (
                                 <button
                                    key={code}
                                    type="button"
                                    onClick={() => {
                                       if (aiLanguage === code) return;
                                       setAiLanguage(code);
                                       loadTrendInsight(code);
                                    }}
                                    className={
                                       "rounded-md px-2 py-0.5 transition-colors " +
                                       (aiLanguage === code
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
                              onClick={() => setAiOpen(false)}
                              className="text-muted hover:text-light text-xs"
                           >
                              Hide
                           </button>
                        </div>
                     </div>

                     {aiLoading && !aiRawText && (
                        <div className="mt-3 space-y-2">
                           <div className="bg-surface/80 h-4 w-2/3 animate-pulse rounded" />
                           <div className="bg-surface/70 h-12 w-full animate-pulse rounded-lg" />
                        </div>
                     )}

                     {!aiLoading && aiError && !aiRawText && (
                        <p className="mt-2 text-xs text-amber-400">{aiError}</p>
                     )}

                     {aiRawText && (
                        <div
                           className={`mt-2.5 space-y-2 leading-relaxed ${AI_FONT_STEPS[aiFontStep]}`}
                        >
                           {(aiInsight.trendSentiment ||
                              aiInsight.headline) && (
                              <div className="flex flex-wrap items-center gap-2">
                                 {aiInsight.trendSentiment && (
                                    <span className="border-brand/30 bg-brand/12 text-brand rounded-md border px-2 py-0.5 font-semibold">
                                       {aiInsight.trendSentiment}
                                    </span>
                                 )}
                                 {aiInsight.headline && (
                                    <span className="text-light font-medium">
                                       {aiInsight.headline}
                                    </span>
                                 )}
                              </div>
                           )}
                           {aiInsight.summary && (
                              <p className="text-muted leading-relaxed">
                                 {aiInsight.summary}
                              </p>
                           )}
                           {aiInsight.volatilityNote && (
                              <p className="text-light/85">
                                 <span className="text-muted">
                                    Range note:{" "}
                                 </span>
                                 {aiInsight.volatilityNote}
                              </p>
                           )}
                           {aiInsight.keyObservations.length > 0 && (
                              <ul className="text-light/90 space-y-1 pt-1">
                                 {aiInsight.keyObservations.map((obs, idx) => (
                                    <li key={idx} className="flex gap-2">
                                       <span className="text-brand">•</span>
                                       <span>{obs}</span>
                                    </li>
                                 ))}
                              </ul>
                           )}
                           <div className="text-muted/80 flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px]">
                              <span>
                                 Informational only — not SEBI-registered
                                 investment advice.
                              </span>
                              {aiMeta?.model && (
                                 <span className="border-line bg-surface/70 text-light/80 rounded border px-1.5 py-0.5 font-medium">
                                    {formatModelTier(aiMeta.model)}
                                 </span>
                              )}
                           </div>
                        </div>
                     )}
                  </div>
               )}
            </div>
         </motion.div>
      </motion.div>
   );
};

export default NavTerminalModal;
