import { getPeriodReturn } from "./periodReturns";

const AI_TIMEOUT_MS = 35000;
const CLIENT_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours (NAVs update once per day)
const STORAGE_PREFIX = "vh_ai_cache_v3_";
const MAX_CHAT_HISTORY = 10;
const MAX_CHAT_MESSAGE_LENGTH = 1200;

const memoryCache = new Map();

/**
 * Maps internal Gemini model IDs to user-friendly tier labels.
 */
export const formatModelTier = (model) => {
   const normalized = String(model || "").toLowerCase();
   if (normalized.includes("helium")) return "Premium";
   if (normalized.includes("flash-lite")) return "Basic";
   return "Basic";
};

/**
 * Resolves the MyNAV `/api/ai` endpoint from `VITE_AI_API` or auto-derives it
 * from `VITE_NAV_DATA_API` (same pattern as `/api/history`).
 */
export const getAiEndpoint = () => {
   const explicit = import.meta.env.VITE_AI_API;
   if (explicit && String(explicit).trim()) {
      return String(explicit).trim();
   }

   const listApi = import.meta.env.VITE_NAV_DATA_API;
   if (!listApi) return null;

   try {
      const url = new URL(String(listApi).trim());
      if (/\/getList\/?$/i.test(url.pathname)) {
         url.pathname = url.pathname.replace(/\/getList\/?$/i, "/ai");
      } else {
         url.pathname = "/api/ai";
      }
      url.search = "";
      return url.toString();
   } catch {
      return null;
   }
};

const roundOrNull = (val, decimals = 2) => {
   const num = Number(val);
   return Number.isFinite(num) ? Number(num.toFixed(decimals)) : null;
};

const SCHEME_CATEGORY_RULES = [
   [/large\s*&\s*mid\s*cap|large\s+and\s+mid\s*cap/i, "Large & Mid Cap"],
   [/elss|tax\s*saver|long\s*term\s*equity/i, "ELSS (Tax Saver)"],
   [/flexi\s*cap/i, "Flexi Cap"],
   [/multi\s*cap/i, "Multi Cap"],
   [/small\s*cap/i, "Small Cap"],
   [/mid\s*cap/i, "Mid Cap"],
   [/large\s*cap|bluechip|top\s*100/i, "Large Cap"],
   [/focused/i, "Focused Equity"],
   [/contra|value/i, "Value / Contra"],
   [
      /multi\s*asset|balanced\s*advantage|dynamic\s*asset|aggressive\s*hybrid|conservative\s*hybrid|equity\s*savings|arbitrage|hybrid/i,
      "Hybrid",
   ],
   [/gold|silver/i, "Commodity (Gold / Silver)"],
   [
      /nasdaq|s&p\s*500|us\s*equity|global|international|overseas|world|feeder|fof/i,
      "International / FoF",
   ],
   [
      /liquid|overnight|money\s*market|ultra\s*short|low\s*duration|short\s*duration|medium\s*duration|corporate\s*bond|gilt|banking\s*&\s*psu\s*debt|credit\s*risk|dynamic\s*bond|debt/i,
      "Debt / Fixed Income",
   ],
   [
      /banking|financial|pharma|healthcare|technology|digital|it\s+fund|infra|psu|defence|energy|power|manufacturing|auto|consumption|fmcg|mnc|esg|dividend\s*yield|momentum|business\s*cycle|thematic|sectoral|special\s*opportunities|transport|logistics|commodities|resources/i,
      "Sectoral / Thematic",
   ],
   [/nifty|sensex|index|etf/i, "Index / ETF"],
];

/**
 * Infers the actual SEBI-style mutual fund category from `schemeName`
 * so custom user folders (e.g. "Primary Funds") aren't mistaken for fund categories.
 */
export const inferFundCategory = (schemeName = "") => {
   const name = String(schemeName || "").trim();
   if (!name) return "Mutual Fund";
   for (const [pattern, category] of SCHEME_CATEGORY_RULES) {
      if (pattern.test(name)) return category;
   }
   return "Diversified Mutual Fund";
};

const readCachedInsight = (cacheKey) => {
   const now = Date.now();
   const mem = memoryCache.get(cacheKey);
   if (mem && mem.expiresAt > now) {
      return mem.value;
   }
   if (mem) memoryCache.delete(cacheKey);

   try {
      const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${cacheKey}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed?.expiresAt > now && parsed?.value?.rawText) {
         memoryCache.set(cacheKey, parsed);
         return parsed.value;
      }
      window.localStorage.removeItem(`${STORAGE_PREFIX}${cacheKey}`);
   } catch {
      // Ignore storage errors
   }
   return null;
};

const writeCachedInsight = (cacheKey, value) => {
   const record = {
      value,
      expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
   };
   memoryCache.set(cacheKey, record);

   try {
      window.localStorage.setItem(
         `${STORAGE_PREFIX}${cacheKey}`,
         JSON.stringify(record),
      );
   } catch {
      // Ignore quota/storage errors
   }
};

const extractSectionMap = (markdown = "") => {
   const sections = {};
   const lines = String(markdown).split(/\r?\n/);
   let currentHeading = null;

   for (const rawLine of lines) {
      const headingMatch = /^###\s+(.+)$/.exec(rawLine.trim());
      if (headingMatch) {
         currentHeading = headingMatch[1].trim().toLowerCase();
         if (!sections[currentHeading]) sections[currentHeading] = [];
         continue;
      }
      if (currentHeading) {
         sections[currentHeading].push(rawLine);
      }
   }
   return sections;
};

/**
 * Strips stray Markdown markers (**, *, __, `, bullet/number prefixes)
 * so streamed text always renders cleanly without raw asterisks.
 */
const sanitizeMarkdownInline = (text = "") =>
   String(text)
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/__(.*?)__/g, "$1")
      .replace(/\*([^*\n]+)\*/g, "$1")
      .replace(/`([^`\n]+)`/g, "$1")
      .replace(/\*{1,3}/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();

/**
 * Cleans multi-line chat text while preserving paragraph breaks and "- " bullets
 * so streamed replies read naturally without raw Markdown markers.
 */
export const sanitizeChatText = (text = "") =>
   String(text)
      .split(/\r?\n/)
      .map((line) => {
         const trimmed = line.trim();
         if (!trimmed) return "";
         const isBullet = /^(?:[-*•])\s+/.test(trimmed);
         const body = isBullet
            ? trimmed.replace(/^(?:[-*•])\s+/, "")
            : trimmed;
         const cleanBody = sanitizeMarkdownInline(body);
         return isBullet && cleanBody ? `- ${cleanBody}` : cleanBody;
      })
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

const extractBullets = (lines = []) =>
   lines
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => line.replace(/^(?:[-*•]|\d+[.)])\s*/, "").trim())
      .map(sanitizeMarkdownInline)
      .filter(Boolean);

const extractParagraph = (lines = []) =>
   sanitizeMarkdownInline(
      lines
         .map((line) => line.trim())
         .filter(Boolean)
         .join(" "),
   );

/**
 * Progressively parses streamed Markdown into Portfolio Health UI sections.
 */
export const parsePortfolioMarkdown = (rawText = "") => {
   const sections = extractSectionMap(rawText);
   return {
      note: extractParagraph(sections.note),
      strengths: extractBullets(sections.strengths),
      watchouts: extractBullets(sections.watchouts),
      tips: extractBullets(sections["suggested tips"] || sections.tips),
   };
};

/**
 * Progressively parses streamed Markdown into Fund Trend UI sections.
 */
export const parseTrendMarkdown = (rawText = "") => {
   const sections = extractSectionMap(rawText);
   const rawSentiment = extractParagraph(sections.sentiment);
   const sentiment =
      ["Bullish", "Sideways", "Bearish", "Volatile"].find((s) =>
         rawSentiment.toLowerCase().includes(s.toLowerCase()),
      ) || "";

   return {
      trendSentiment: sentiment,
      headline: extractParagraph(sections.headline),
      summary: extractParagraph(sections.summary),
      volatilityNote: extractParagraph(sections["range note"]),
      keyObservations: extractBullets(sections["key observations"]),
   };
};

const callAiStream = async (
   payload,
   cacheKey,
   { force = false, onChunk, signal } = {},
) => {
   const useCache = Boolean(cacheKey);
   if (useCache && !force) {
      const cached = readCachedInsight(cacheKey);
      if (cached) {
         onChunk?.(cached.rawText, cached.meta, true);
         return { ...cached, fromClientCache: true };
      }
   }

   const endpoint = getAiEndpoint();
   if (!endpoint) {
      throw new Error("AI endpoint is not configured.");
   }

   const controller = new AbortController();
   const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
   const onExternalAbort = () => controller.abort();
   signal?.addEventListener("abort", onExternalAbort, { once: true });

   try {
      const response = await fetch(endpoint, {
         method: "POST",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify({ ...payload, stream: true, force }),
         signal: controller.signal,
      });

      const contentType = response.headers.get("content-type") || "";
      if (!response.ok) {
         const errJson = await response.json().catch(() => ({}));
         throw new Error(
            errJson?.error ||
               "AI insights are temporarily unavailable — please try again in a moment.",
         );
      }

      if (!contentType.includes("text/event-stream") || !response.body) {
         const json = await response.json().catch(() => ({}));
         if (!json?.data) {
            throw new Error(
               json?.error ||
                  "AI insights are temporarily unavailable — please try again in a moment.",
            );
         }
         const value = { rawText: String(json.data), meta: json.meta || {} };
         if (useCache) writeCachedInsight(cacheKey, value);
         onChunk?.(value.rawText, value.meta, false);
         return { ...value, fromClientCache: false };
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullText = "";
      let finalMeta = {};

      const processEventBlock = (block) => {
         for (const line of block.split("\n")) {
            if (!line.startsWith("data:")) continue;
            const rawJson = line.slice(5).trim();
            if (!rawJson) continue;

            let evt;
            try {
               evt = JSON.parse(rawJson);
            } catch {
               continue;
            }

            if (evt.type === "delta" && evt.text) {
               fullText += evt.text;
               onChunk?.(fullText, finalMeta, false);
            } else if (evt.type === "done") {
               finalMeta = evt.meta || {};
            } else if (evt.type === "error") {
               throw new Error(
                  evt.error ||
                     "AI insights are temporarily unavailable — please try again in a moment.",
               );
            }
         }
      };

      while (true) {
         const { done, value } = await reader.read();
         if (done) {
            buffer += decoder.decode();
            break;
         }

         buffer += decoder.decode(value, { stream: true });
         const events = buffer.split("\n\n");
         buffer = events.pop() || "";

         for (const block of events) {
            processEventBlock(block);
         }
      }

      if (buffer.trim()) {
         processEventBlock(buffer);
      }

      if (!fullText.trim()) {
         throw new Error("Empty AI response received — please try again.");
      }

      const value = { rawText: fullText, meta: finalMeta };
      if (useCache) writeCachedInsight(cacheKey, value);
      onChunk?.(fullText, finalMeta, false);
      return { ...value, fromClientCache: false };
   } catch (err) {
      if (err?.name === "AbortError") {
         if (signal?.aborted) throw err;
         throw new Error(
            "AI request timed out — please try again in a moment.",
         );
      }
      throw err;
   } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onExternalAbort);
   }
};

const buildSanitizedPortfolio = (funds = [], totals = {}) => {
   const sanitizedFunds = funds.slice(0, 50).map((fund) => {
      const invested = Number(fund?.investedAmount) || 0;
      const currentValue =
         (Number(fund?.units) || 0) * (Number(fund?.nav) || 0);
      const gainLossPct =
         invested > 0 ? ((currentValue - invested) / invested) * 100 : null;

      return {
         schemeName: String(fund?.schemeName || "").trim(),
         fundCategory: inferFundCategory(fund?.schemeName),
         userGroup: String(fund?.category || "").trim() || undefined,
         invested: roundOrNull(invested, 2),
         currentValue: roundOrNull(currentValue, 2),
         gainLossPct: roundOrNull(gainLossPct, 2),
         return1d: roundOrNull(getPeriodReturn(fund, "1D")?.percent, 2),
         return1w: roundOrNull(getPeriodReturn(fund, "1W")?.percent, 2),
         return1m: roundOrNull(getPeriodReturn(fund, "1M")?.percent, 2),
      };
   });

   const totalInvested = Number(totals?.invested) || 0;
   const totalCurrent = Number(totals?.current) || 0;
   const totalGainPct =
      totalInvested > 0
         ? ((totalCurrent - totalInvested) / totalInvested) * 100
         : null;

   return {
      summary: {
         totalInvested: roundOrNull(totalInvested, 2),
         totalCurrent: roundOrNull(totalCurrent, 2),
         totalGainPct: roundOrNull(totalGainPct, 2),
      },
      funds: sanitizedFunds,
   };
};

/**
 * Streams Level 1 Portfolio Health Insights (default Hinglish) with 24h cache
 * and strict zero-PII sanitization (never folioNumber, email, UID, or name).
 */
export const streamPortfolioHealthInsight = async (
   funds = [],
   totals = {},
   options = {},
) => {
   const language = options?.language === "en" ? "en" : "hinglish";
   const sanitized = buildSanitizedPortfolio(funds, totals);

   const payload = {
      mode: "portfolio_health",
      language,
      ...sanitized,
   };

   const latestDateKey =
      funds
         .map((f) => String(f?.navDate || "").slice(0, 10))
         .sort()
         .pop() || "today";
   const cacheKey = `portfolio_${language}_${sanitized.funds.length}_${roundOrNull(sanitized.summary.totalCurrent, 0)}_${latestDateKey}`;
   return callAiStream(payload, cacheKey, options);
};

/**
 * Streams multi-turn interactive VestHub AI Assistant chat replies
 * with strict zero-PII portfolio context, max 10-turn history, and no caching.
 */
export const streamPortfolioChat = async (
   funds = [],
   totals = {},
   messages = [],
   options = {},
) => {
   const language = options?.language === "en" ? "en" : "hinglish";
   const sanitized = buildSanitizedPortfolio(funds, totals);
   const sanitizedMessages = messages
      .slice(-MAX_CHAT_HISTORY)
      .map((msg) => ({
         role: msg?.role === "assistant" ? "assistant" : "user",
         text: String(msg?.text ?? "")
            .trim()
            .slice(0, MAX_CHAT_MESSAGE_LENGTH),
      }))
      .filter((msg) => msg.text.length > 0);

   const payload = {
      mode: "portfolio_chat",
      language,
      ...sanitized,
      messages: sanitizedMessages,
   };

   return callAiStream(payload, null, { ...options, force: true });
};

/**
 * Streams Level 1 Fund Trend Explanation (default Hinglish) with 24h cache
 * and strict zero-PII sanitization.
 */
export const streamFundTrendInsight = async (
   {
      schemeName,
      category,
      timeframe,
      latestNav,
      periodReturnPct,
      lowNav,
      highNav,
      points = [],
   },
   options = {},
) => {
   const language = options?.language === "en" ? "en" : "hinglish";
   const payload = {
      mode: "fund_trend",
      language,
      schemeName: String(schemeName || "").trim(),
      fundCategory: inferFundCategory(schemeName),
      userGroup: String(category || "").trim() || undefined,
      timeframe: String(timeframe || "1M").trim(),
      latestNav: roundOrNull(latestNav, 4),
      periodReturnPct: roundOrNull(periodReturnPct, 2),
      lowNav: roundOrNull(lowNav, 4),
      highNav: roundOrNull(highNav, 4),
      points: points.map((p) => ({
         date: p.time || p.date,
         nav: roundOrNull(p.close ?? p.nav ?? p.value, 4),
      })),
   };

   const lastPointDate = points[points.length - 1]?.time || "latest";
   const cacheKey = `trend_${language}_${payload.schemeName.slice(0, 32)}_${payload.timeframe}_${payload.latestNav}_${lastPointDate}`;
   return callAiStream(payload, cacheKey, options);
};

const TITLE_FILLER_PREFIX =
   /^(?:hey|hi|hello|bhai|yaar|please|pls|can you|could you|tell me|explain|show me|give me|batao|btao|mujhe|mere portfolio me(?:in)?|mera|meri|mere|kya mere portfolio me(?:in)?|kya)\s+/i;

const TITLE_FILLER_SUFFIX =
   /\s*(?:please|pls|karo|karna|batao|btao|bata do|bataye|hoga|hain|hai|chahiye|karoon|karu|should i do)?[?!.,:;]*$/i;

/**
 * Derives a crisp, instant heading from the first user prompt
 * (zero extra API calls, free-tier safe).
 */
export const generateChatTitle = (prompt = "") => {
   let clean = String(prompt ?? "")
      .replace(/\s+/g, " ")
      .trim();
   if (!clean) return "Portfolio chat";

   // Strip up to 2 conversational leading filler phrases
   for (let i = 0; i < 2; i += 1) {
      clean = clean.replace(TITLE_FILLER_PREFIX, "").trim();
   }
   clean = clean.replace(TITLE_FILLER_SUFFIX, "").trim();
   clean = clean.replace(/[?!.,:;]+$/g, "").trim();

   if (!clean) {
      clean = String(prompt).replace(/\s+/g, " ").trim();
   }

   const maxLen = 40;
   if (clean.length > maxLen) {
      const cut = clean.slice(0, maxLen);
      const lastSpace = cut.lastIndexOf(" ");
      clean = (lastSpace > 18 ? cut.slice(0, lastSpace) : cut).trim() + "…";
   }

   return clean.charAt(0).toUpperCase() + clean.slice(1);
};

/**
 * Formats an epoch timestamp as a compact Antigravity-style age badge
 * (e.g., "now", "5m", "2h", "3d", "2w", "1mo").
 */
export const formatRelativeTime = (timestampMs, nowMs = Date.now()) => {
   const ts = Number(timestampMs);
   if (!Number.isFinite(ts) || ts <= 0) return "now";
   const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
   if (diffSec < 60) return "now";
   const diffMin = Math.floor(diffSec / 60);
   if (diffMin < 60) return `${diffMin}m`;
   const diffHr = Math.floor(diffMin / 60);
   if (diffHr < 24) return `${diffHr}h`;
   const diffDay = Math.floor(diffHr / 24);
   if (diffDay < 7) return `${diffDay}d`;
   const diffWk = Math.floor(diffDay / 7);
   if (diffWk < 5) return `${diffWk}w`;
   const diffMo = Math.floor(diffDay / 30);
   if (diffMo < 12) return `${diffMo}mo`;
   const diffYr = Math.floor(diffDay / 365);
   return `${diffYr}y`;
};
