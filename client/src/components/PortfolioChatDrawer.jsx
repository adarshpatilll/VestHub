import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
   AlertTriangle,
   ArrowLeft,
   History,
   MessageSquarePlus,
   RefreshCw,
   Send,
   Sparkles,
   Square,
   Trash2,
   X,
} from "lucide-react";
import { toast } from "sonner";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import { deleteAiChat, getAiChats, saveAiChat } from "../firebase/data";
import Tooltip from "./Tooltip";
import {
   formatModelTier,
   formatRelativeTime,
   generateChatTitle,
   sanitizeChatText,
   streamPortfolioChat,
} from "../lib/aiInsights";

const FONT_STEPS = [
   { body: "text-[11px]", meta: "text-[10px]" },
   { body: "text-xs", meta: "text-[11px]" },
   { body: "text-sm", meta: "text-xs" },
];
const FONT_STORAGE_KEY = "vh_ai_font_step";

const QUICK_PROMPTS = {
   hinglish: [
      "Mera sabse zyada risk kis category mein hai?",
      "1M top aur bottom performers compare karo",
      "₹5,000 monthly SIP kaise allocate karoon?",
      "Kya mere portfolio mein category overlap hai?",
   ],
   en: [
      "Where is my highest risk by category?",
      "Compare my 1M top and bottom performers",
      "How should I allocate a ₹5,000 monthly SIP?",
      "Do I have fund category overlap?",
   ],
};

const renderCleanMessage = (text) => {
   const clean = sanitizeChatText(text);
   if (!clean) return null;

   const lines = clean.split("\n");
   const blocks = [];
   let currentList = [];

   const flushList = () => {
      if (currentList.length > 0) {
         blocks.push({ type: "list", items: currentList });
         currentList = [];
      }
   };

   for (const line of lines) {
      if (!line.trim()) {
         flushList();
         continue;
      }
      if (line.startsWith("- ")) {
         currentList.push(line.slice(2).trim());
      } else {
         flushList();
         blocks.push({ type: "para", text: line });
      }
   }
   flushList();

   return (
      <div className="space-y-2">
         {blocks.map((block, idx) =>
            block.type === "list" ? (
               <ul key={idx} className="space-y-1.5 pl-1">
                  {block.items.map((item, itemIdx) => (
                     <li key={itemIdx} className="flex gap-2">
                        <span className="text-brand shrink-0">•</span>
                        <span>{item}</span>
                     </li>
                  ))}
               </ul>
            ) : (
               <p key={idx}>{block.text}</p>
            ),
         )}
      </div>
   );
};

let msgCounter = 0;
const nextId = (prefix = "chat") => {
   msgCounter += 1;
   return `${prefix}_${Date.now()}_${msgCounter}`;
};

const PortfolioChatDrawer = ({
   open,
   onClose,
   funds = [],
   totals = {},
   seedRequest = null,
   onSeedConsumed,
}) => {
   useBodyScrollLock(Boolean(open));
   const reduceMotion = usePrefersReducedMotion();

   const [view, setView] = useState("chat"); // "chat" | "history"
   const [activeChatId, setActiveChatId] = useState(null);
   const [activeChatTitle, setActiveChatTitle] = useState("");
   const [messages, setMessages] = useState([]);
   const [input, setInput] = useState("");
   const [streaming, setStreaming] = useState(false);
   const [lastMeta, setLastMeta] = useState(null);
   const [errorState, setErrorState] = useState(null);
   const [language, setLanguage] = useState("hinglish");

   const [savedChats, setSavedChats] = useState([]);
   const [historyLoaded, setHistoryLoaded] = useState(false);
   const [historyLoading, setHistoryLoading] = useState(false);
   const [historyError, setHistoryError] = useState("");
   const [confirmDeleteId, setConfirmDeleteId] = useState(null);
   const [deletingId, setDeletingId] = useState(null);
   const [nowTick, setNowTick] = useState(() => Date.now());

   const [fontStep, setFontStep] = useState(() => {
      try {
         const saved = Number(window.localStorage.getItem(FONT_STORAGE_KEY));
         return saved >= 0 && saved < FONT_STEPS.length ? saved : 1;
      } catch {
         return 1;
      }
   });

   const abortRef = useRef(null);
   const scrollRef = useRef(null);
   const inputRef = useRef(null);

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

   const loadHistory = useCallback(
      async (force = false) => {
         if (!force && historyLoaded) return;
         setHistoryLoading(true);
         setHistoryError("");
         try {
            const list = await getAiChats();
            setSavedChats(list);
            setHistoryLoaded(true);
            setNowTick(Date.now());
         } catch {
            setHistoryError(
               "Couldn't load saved chats right now. Please try again.",
            );
         } finally {
            setHistoryLoading(false);
         }
      },
      [historyLoaded],
   );

   const scrollToBottom = useCallback(() => {
      const el = scrollRef.current;
      if (!el || view !== "chat") return;
      el.scrollTop = el.scrollHeight;
   }, [view]);

   useEffect(() => {
      if (open && view === "chat") {
         scrollToBottom();
      }
   }, [messages, streaming, errorState, open, view, scrollToBottom]);

   useEffect(() => {
      if (!open) {
         abortRef.current?.abort();
         setStreaming(false);
         setConfirmDeleteId(null);
         return;
      }

      loadHistory(false);

      if (seedRequest) {
         if (
            seedRequest.language === "en" ||
            seedRequest.language === "hinglish"
         ) {
            setLanguage(seedRequest.language);
         }
         if (seedRequest.prompt) {
            setInput(seedRequest.prompt);
         }
         setView("chat");
         onSeedConsumed?.();
      }

      const isDesktopPointer =
         typeof window !== "undefined" &&
         window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches;
      if (!isDesktopPointer || view !== "chat") return undefined;
      const timer = setTimeout(() => {
         inputRef.current?.focus();
      }, 120);
      return () => clearTimeout(timer);
   }, [open, seedRequest, onSeedConsumed, loadHistory, view]);

   useEffect(() => {
      const el = inputRef.current;
      if (!el) return;
      el.style.height = "auto";
      const nextHeight = Math.min(el.scrollHeight, 112);
      el.style.height = `${nextHeight}px`;
      el.style.overflowY = el.scrollHeight > 112 ? "auto" : "hidden";
   }, [input, open, view]);

   useEffect(() => {
      if (!open) return;
      const onKey = (e) => {
         if (e.key === "Escape") {
            if (confirmDeleteId) {
               setConfirmDeleteId(null);
            } else if (view === "history") {
               setView("chat");
            } else {
               onClose?.();
            }
         }
      };
      document.addEventListener("keydown", onKey);
      return () => document.removeEventListener("keydown", onKey);
   }, [open, onClose, view, confirmDeleteId]);

   const stopStreaming = useCallback(() => {
      abortRef.current?.abort();
      abortRef.current = null;
      setStreaming(false);
   }, []);

   const persistChatSnapshot = useCallback(
      async ({ chatId, title, lang, finalMessages, isNew }) => {
         const cleanList = finalMessages
            .filter((m) => m && typeof m.text === "string" && m.text.trim())
            .map((m) => ({
               id: m.id,
               role: m.role === "assistant" ? "assistant" : "user",
               text: m.text.trim(),
            }));
         if (cleanList.length === 0) return;

         const now = Date.now();
         const lastText = cleanList[cleanList.length - 1].text
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 90);

         // Optimistically update local history list immediately
         setSavedChats((prev) => {
            const entry = {
               id: chatId,
               title,
               language: lang,
               preview: lastText,
               messages: cleanList.slice(-60),
               messageCount: Math.min(cleanList.length, 60),
               createdAtMs: isNew
                  ? now
                  : prev.find((c) => c.id === chatId)?.createdAtMs || now,
               updatedAtMs: now,
            };
            const rest = prev.filter((c) => c.id !== chatId);
            return [entry, ...rest].slice(0, 30);
         });
         setNowTick(now);

         try {
            await saveAiChat({
               id: chatId,
               title,
               language: lang,
               messages: cleanList,
               isNew,
            });
         } catch {
            toast.error("Couldn't sync chat to history.");
         }
      },
      [],
   );

   const resetChat = useCallback(() => {
      stopStreaming();
      setActiveChatId(null);
      setActiveChatTitle("");
      setMessages([]);
      setInput("");
      setErrorState(null);
      setLastMeta(null);
      setConfirmDeleteId(null);
      setView("chat");
      inputRef.current?.focus();
   }, [stopStreaming]);

   const openHistoryView = useCallback(() => {
      setConfirmDeleteId(null);
      setNowTick(Date.now());
      if (view === "history") {
         setView("chat");
      } else {
         setView("history");
         loadHistory(!historyLoaded);
      }
   }, [view, loadHistory, historyLoaded]);

   const selectSavedChat = useCallback(
      (chat) => {
         if (!chat) return;
         stopStreaming();
         setActiveChatId(chat.id);
         setActiveChatTitle(chat.title);
         setLanguage(chat.language === "en" ? "en" : "hinglish");
         setMessages(
            (chat.messages || []).map((m, idx) => ({
               id: m.id || `hist_${chat.id}_${idx}`,
               role: m.role === "assistant" ? "assistant" : "user",
               text: String(m.text || ""),
               streaming: false,
            })),
         );
         setErrorState(null);
         setLastMeta(null);
         setConfirmDeleteId(null);
         setView("chat");
      },
      [stopStreaming],
   );

   const handleDeleteChat = useCallback(
      async (chatId) => {
         if (!chatId || deletingId) return;
         setDeletingId(chatId);
         try {
            await deleteAiChat(chatId);
            setSavedChats((prev) => prev.filter((c) => c.id !== chatId));
            setConfirmDeleteId(null);
            if (activeChatId === chatId) {
               stopStreaming();
               setActiveChatId(null);
               setActiveChatTitle("");
               setMessages([]);
               setErrorState(null);
               setLastMeta(null);
            }
            toast.success("Chat deleted");
         } catch {
            toast.error("Couldn't delete chat. Please try again.");
         } finally {
            setDeletingId(null);
         }
      },
      [deletingId, activeChatId, stopStreaming],
   );

   const sendMessage = useCallback(
      async (rawText, historyOverride = null) => {
         const trimmed = String(rawText ?? "").trim();
         if (!trimmed || !funds.length || streaming) return;

         abortRef.current?.abort();
         const controller = new AbortController();
         abortRef.current = controller;

         const baseMessages = historyOverride ?? messages;
         const isNewChat = !activeChatId;
         const chatId = activeChatId || nextId("thread");
         const chatTitle =
            activeChatTitle ||
            generateChatTitle(
               baseMessages.find((m) => m.role === "user")?.text || trimmed,
            );

         if (isNewChat) {
            setActiveChatId(chatId);
            setActiveChatTitle(chatTitle);
         }

         const userMsg = { id: nextId("usr"), role: "user", text: trimmed };
         const assistantId = nextId("ast");
         const nextHistory = [...baseMessages, userMsg];

         setView("chat");
         setInput("");
         setErrorState(null);
         setStreaming(true);
         setMessages([
            ...nextHistory,
            { id: assistantId, role: "assistant", text: "", streaming: true },
         ]);

         let latestAssistantText = "";

         try {
            const res = await streamPortfolioChat(funds, totals, nextHistory, {
               language,
               signal: controller.signal,
               onChunk: (accumulatedText, chunkMeta) => {
                  latestAssistantText = accumulatedText;
                  setMessages((prev) =>
                     prev.map((m) =>
                        m.id === assistantId
                           ? { ...m, text: accumulatedText, streaming: true }
                           : m,
                     ),
                  );
                  if (chunkMeta && Object.keys(chunkMeta).length > 0) {
                     setLastMeta(chunkMeta);
                  }
               },
            });

            const completedMessages = [
               ...nextHistory,
               { id: assistantId, role: "assistant", text: res.rawText },
            ];
            setMessages(
               completedMessages.map((m) =>
                  m.id === assistantId ? { ...m, streaming: false } : m,
               ),
            );
            if (res.meta) setLastMeta(res.meta);

            persistChatSnapshot({
               chatId,
               title: chatTitle,
               lang: language,
               finalMessages: completedMessages,
               isNew: isNewChat,
            });
         } catch (err) {
            if (err?.name === "AbortError") {
               const trimmedReply = latestAssistantText.trim();
               setMessages((prev) =>
                  prev
                     .map((m) =>
                        m.id === assistantId ? { ...m, streaming: false } : m,
                     )
                     .filter((m) => !(m.id === assistantId && !m.text.trim())),
               );
               if (trimmedReply) {
                  persistChatSnapshot({
                     chatId,
                     title: chatTitle,
                     lang: language,
                     finalMessages: [
                        ...nextHistory,
                        {
                           id: assistantId,
                           role: "assistant",
                           text: trimmedReply,
                        },
                     ],
                     isNew: isNewChat,
                  });
               }
               return;
            }
            setMessages((prev) => prev.filter((m) => m.id !== assistantId));
            setErrorState({
               message:
                  err?.message ||
                  "AI assistant is temporarily unavailable — please try again in a moment.",
               retryText: trimmed,
               retryHistory: baseMessages,
            });
         } finally {
            if (abortRef.current === controller) {
               abortRef.current = null;
               setStreaming(false);
            }
         }
      },
      [
         funds,
         totals,
         messages,
         language,
         streaming,
         activeChatId,
         activeChatTitle,
         persistChatSnapshot,
      ],
   );

   const handleKeyDown = (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
         e.preventDefault();
         sendMessage(input);
      }
   };

   const chips = QUICK_PROMPTS[language] || QUICK_PROMPTS.hinglish;

   return (
      <AnimatePresence>
         {open && (
            <motion.div
               initial={reduceMotion ? false : { opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={reduceMotion ? undefined : { opacity: 0 }}
               transition={{ duration: reduceMotion ? 0 : 0.16 }}
               className="fixed inset-0 z-50 flex items-end justify-end overscroll-none bg-black/70 backdrop-blur-sm sm:items-stretch"
            >
               <motion.div
                  initial={reduceMotion ? false : { opacity: 0, x: 28 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, x: 20 }}
                  transition={{ duration: reduceMotion ? 0 : 0.2 }}
                  role="dialog"
                  aria-modal="true"
                  aria-label="VestHub AI Assistant"
                  className="vh-panel flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl rounded-b-none border-b-0 shadow-2xl sm:h-dvh sm:w-[440px] sm:rounded-l-2xl sm:rounded-r-none sm:border-r-0 sm:border-b"
               >
                  {/* Sticky Header */}
                  <div className="border-line flex shrink-0 flex-col gap-2.5 border-b px-4 py-3.5 sm:px-5">
                     <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                           <div className="bg-brand/12 text-brand border-brand/30 flex size-9 shrink-0 items-center justify-center rounded-xl border">
                              <Sparkles size={17} />
                           </div>
                           <div className="min-w-0">
                              <h2 className="vh-heading truncate text-base sm:text-lg">
                                 {view === "history"
                                    ? "Chat History"
                                    : activeChatTitle || "VestHub AI Assistant"}
                              </h2>
                              <p className="text-muted truncate text-[11px]">
                                 {view === "history"
                                    ? `${savedChats.length} / 30 saved chats`
                                    : "Zero-PII • Synced to your account"}
                              </p>
                           </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                           <Tooltip label="New chat" side="bottom">
                              <button
                                 type="button"
                                 onClick={resetChat}
                                 disabled={
                                    view === "chat" &&
                                    messages.length === 0 &&
                                    !errorState
                                 }
                                 aria-label="Start a new chat"
                                 className="border-line bg-surface-raised/80 text-muted hover:text-light grid size-8 place-items-center rounded-xl border transition-colors disabled:opacity-40"
                              >
                                 <MessageSquarePlus size={14} />
                              </button>
                           </Tooltip>
                           <Tooltip label="Close (Esc)" side="bottom">
                              <button
                                 type="button"
                                 onClick={onClose}
                                 aria-label="Close AI assistant"
                                 className="border-line bg-surface-raised/80 text-muted hover:text-light grid size-8 place-items-center rounded-xl border transition-colors"
                              >
                                 <X size={16} />
                              </button>
                           </Tooltip>
                        </div>
                     </div>

                     {/* Controls row: A-/A+ on left, History + Hinglish/EN on right */}
                     <div className="flex items-center justify-between gap-2">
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

                        <div className="flex items-center gap-1.5">
                           <Tooltip
                              label={
                                 view === "history"
                                    ? "Back to chat"
                                    : "Chat history"
                              }
                              side="bottom"
                           >
                              <button
                                 type="button"
                                 onClick={openHistoryView}
                                 aria-label={
                                    view === "history"
                                       ? "Back to current chat"
                                       : "Open chat history"
                                 }
                                 aria-pressed={view === "history"}
                                 className={
                                    "border-line flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium transition-colors " +
                                    (view === "history"
                                       ? "border-brand/35 bg-brand/15 text-brand font-semibold"
                                       : "bg-surface-raised/80 text-muted hover:text-light")
                                 }
                              >
                                 <History size={13} />
                                 <span>History</span>
                              </button>
                           </Tooltip>

                           <div className="border-line bg-surface-raised/80 flex items-center rounded-xl border p-0.5 text-[11px] font-medium">
                              {[
                                 ["hinglish", "Hinglish"],
                                 ["en", "EN"],
                              ].map(([code, label]) => (
                                 <button
                                    key={code}
                                    type="button"
                                    onClick={() => setLanguage(code)}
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
                        </div>
                     </div>
                  </div>

                  {/* Body: History View OR Chat Thread */}
                  {view === "history" ? (
                     <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                        {/* Sticky History Sub-header */}
                        <div className="border-line flex shrink-0 items-center justify-between gap-2 border-b px-4 py-2.5 sm:px-5">
                           <button
                              type="button"
                              onClick={() => {
                                 setConfirmDeleteId(null);
                                 setView("chat");
                              }}
                              className="text-muted hover:text-light inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
                           >
                              <ArrowLeft size={14} /> Back to chat
                           </button>

                           <button
                              type="button"
                              onClick={() => loadHistory(true)}
                              disabled={historyLoading}
                              aria-label="Refresh chat history"
                              className="text-muted hover:text-light inline-flex items-center gap-1 text-[11px] font-medium transition-colors disabled:opacity-50"
                           >
                              <RefreshCw
                                 size={12}
                                 className={
                                    historyLoading ? "animate-spin" : ""
                                 }
                              />
                              Refresh
                           </button>
                        </div>

                        {/* Scrollable Histories (hidden scrollbar) */}
                        <div className="hide-scrollbar flex-1 space-y-2.5 overflow-y-auto px-4 py-3 sm:px-5">
                           {historyLoading && savedChats.length === 0 ? (
                              <div className="space-y-2.5 pt-2">
                                 {[0, 1, 2].map((i) => (
                                    <div
                                       key={i}
                                       className="bg-surface-raised/60 h-16 animate-pulse rounded-2xl"
                                    />
                                 ))}
                              </div>
                           ) : historyError && savedChats.length === 0 ? (
                              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs">
                                 <p className="text-light font-medium">
                                    {historyError}
                                 </p>
                                 <button
                                    type="button"
                                    onClick={() => loadHistory(true)}
                                    className="vh-chip hover:text-light mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px]"
                                 >
                                    <RefreshCw size={12} /> Try again
                                 </button>
                              </div>
                           ) : savedChats.length === 0 ? (
                              <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-3 py-8 text-center">
                                 <div className="bg-surface-raised/60 border-line text-muted grid size-12 place-items-center rounded-2xl border">
                                    <History size={20} />
                                 </div>
                                 <div>
                                    <p className="text-light text-sm font-semibold">
                                       No saved chats yet
                                    </p>
                                    <p className="text-muted mt-1 max-w-xs text-xs">
                                       {language === "hinglish"
                                          ? "Aapki conversations automatically yahan save ho jaati hain."
                                          : "Your conversations are automatically saved here."}
                                    </p>
                                 </div>
                                 <button
                                    type="button"
                                    onClick={resetChat}
                                    className="vh-chip border-brand/35 bg-brand/10 text-brand hover:bg-brand/18 mt-1 px-3.5 py-2 text-xs font-semibold transition-colors"
                                 >
                                    Start a chat
                                 </button>
                              </div>
                           ) : (
                              <div className="space-y-2">
                                 {savedChats.map((chat) => {
                                    const isActive = chat.id === activeChatId;
                                    const isConfirming =
                                       confirmDeleteId === chat.id;
                                    const isDeleting = deletingId === chat.id;

                                    return (
                                       <div
                                          key={chat.id}
                                          className={
                                             "group rounded-2xl border transition-colors " +
                                             (isActive
                                                ? "border-brand/40 bg-brand/8"
                                                : "border-line bg-surface-raised/45 hover:border-brand/30")
                                          }
                                       >
                                          <div className="flex items-center gap-2 px-3.5 py-3">
                                             <button
                                                type="button"
                                                onClick={() =>
                                                   selectSavedChat(chat)
                                                }
                                                className="min-w-0 flex-1 text-left"
                                             >
                                                <div className="flex items-center justify-between gap-2">
                                                   <p className="text-light truncate text-xs font-semibold">
                                                      {chat.title}
                                                   </p>
                                                </div>
                                                {chat.preview && (
                                                   <p className="text-muted mt-1 truncate text-[11px]">
                                                      {chat.preview}
                                                   </p>
                                                )}
                                                <div className="text-muted mt-1.5 flex items-center gap-2 text-[10px]">
                                                   <span>
                                                      {chat.messageCount}{" "}
                                                      {chat.messageCount === 1
                                                         ? "msg"
                                                         : "msgs"}
                                                   </span>
                                                   <span>•</span>
                                                   <span className="uppercase">
                                                      {chat.language === "en"
                                                         ? "EN"
                                                         : "Hinglish"}
                                                   </span>
                                                   <span>•</span>
                                                   <span className="whitespace-nowrap">
                                                      {formatRelativeTime(
                                                         chat.updatedAtMs,
                                                         nowTick,
                                                      )}
                                                   </span>
                                                </div>
                                             </button>

                                             {!isConfirming && (
                                                <Tooltip
                                                   label="Delete chat"
                                                   side="left"
                                                >
                                                   <button
                                                      type="button"
                                                      onClick={() =>
                                                         setConfirmDeleteId(
                                                            chat.id,
                                                         )
                                                      }
                                                      aria-label={`Delete ${chat.title}`}
                                                      className="text-muted hover:text-negative hover:bg-negative/10 grid size-7 shrink-0 place-items-center rounded-lg transition-colors"
                                                   >
                                                      <Trash2 size={13} />
                                                   </button>
                                                </Tooltip>
                                             )}
                                          </div>

                                          {isConfirming && (
                                             <div className="border-line flex items-center justify-between gap-2 border-t px-3.5 py-2 text-[11px]">
                                                <span className="text-muted">
                                                   Delete this chat?
                                                </span>
                                                <div className="flex items-center gap-1.5">
                                                   <button
                                                      type="button"
                                                      onClick={() =>
                                                         setConfirmDeleteId(
                                                            null,
                                                         )
                                                      }
                                                      disabled={isDeleting}
                                                      className="border-line text-muted hover:text-light rounded-lg border px-2.5 py-1 transition-colors disabled:opacity-50"
                                                   >
                                                      Cancel
                                                   </button>
                                                   <button
                                                      type="button"
                                                      onClick={() =>
                                                         handleDeleteChat(
                                                            chat.id,
                                                         )
                                                      }
                                                      disabled={isDeleting}
                                                      className="bg-negative/15 text-negative border-negative/35 hover:bg-negative/25 rounded-lg border px-2.5 py-1 font-semibold transition-colors disabled:opacity-50"
                                                   >
                                                      {isDeleting
                                                         ? "Deleting..."
                                                         : "Delete"}
                                                   </button>
                                                </div>
                                             </div>
                                          )}
                                       </div>
                                    );
                                 })}
                              </div>
                           )}
                        </div>
                     </div>
                  ) : (
                     <div
                        ref={scrollRef}
                        className="hide-scrollbar flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5"
                     >
                        {messages.length === 0 && !errorState ? (
                           <div className="flex h-full flex-col justify-center gap-5 py-4">
                              <div className="text-center">
                                 <div className="bg-brand/10 text-brand border-brand/25 mx-auto mb-3 grid size-12 place-items-center rounded-2xl border">
                                    <Sparkles size={22} />
                                 </div>
                                 <p className="text-light text-sm font-semibold">
                                    {language === "hinglish"
                                       ? "Apne portfolio ke baare mein kuch bhi poochiye"
                                       : "Ask anything about your portfolio"}
                                 </p>
                                 <p className="text-muted mx-auto mt-1 max-w-xs text-xs leading-relaxed">
                                    {language === "hinglish"
                                       ? "Sirf anonymized fund metrics use hote hain — naam, email, ya folio number kabhi share nahi hota."
                                       : "Only anonymized fund metrics are sent — your name, email, and folio numbers stay private."}
                                 </p>
                              </div>

                              <div className="space-y-2">
                                 <p className="text-muted text-center text-[10px] font-semibold tracking-wider uppercase">
                                    Quick Ask
                                 </p>
                                 <div className="grid gap-2">
                                    {chips.map((prompt) => (
                                       <button
                                          key={prompt}
                                          type="button"
                                          disabled={!funds.length}
                                          onClick={() => sendMessage(prompt)}
                                          className="vh-chip hover:border-brand/40 hover:text-light w-full justify-start px-3.5 py-2.5 text-left text-xs leading-snug transition-colors disabled:opacity-50"
                                       >
                                          {prompt}
                                       </button>
                                    ))}
                                 </div>
                              </div>
                           </div>
                        ) : (
                           <>
                              {messages.map((msg) => {
                                 const isUser = msg.role === "user";
                                 return (
                                    <div
                                       key={msg.id}
                                       className={
                                          "flex " +
                                          (isUser
                                             ? "justify-end"
                                             : "justify-start")
                                       }
                                    >
                                       <div
                                          className={
                                             "max-w-[88%] rounded-2xl px-3.5 py-2.5 leading-relaxed " +
                                             fontClasses.body +
                                             (isUser
                                                ? " bg-brand/15 text-light border-brand/30 rounded-br-md border"
                                                : " bg-surface-raised/60 text-light/95 border-line rounded-bl-md border")
                                          }
                                       >
                                          {isUser ? (
                                             <p className="whitespace-pre-wrap">
                                                {msg.text}
                                             </p>
                                          ) : msg.text ? (
                                             <>
                                                {renderCleanMessage(msg.text)}
                                                {msg.streaming && (
                                                   <span className="bg-brand ml-1 inline-block size-1.5 animate-ping rounded-full align-middle" />
                                                )}
                                             </>
                                          ) : (
                                             <span className="text-brand flex items-center gap-2 font-medium">
                                                <Sparkles
                                                   size={13}
                                                   className="animate-pulse"
                                                />
                                                {language === "hinglish"
                                                   ? "Soch raha hoon..."
                                                   : "Thinking..."}
                                             </span>
                                          )}
                                       </div>
                                    </div>
                                 );
                              })}
                           </>
                        )}

                        {errorState && (
                           <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs">
                              <div className="flex items-start gap-2.5">
                                 <AlertTriangle
                                    size={16}
                                    className="mt-0.5 shrink-0 text-amber-400"
                                 />
                                 <div className="min-w-0 flex-1">
                                    <p className="text-light font-medium">
                                       {errorState.message}
                                    </p>
                                    <button
                                       type="button"
                                       onClick={() =>
                                          sendMessage(
                                             errorState.retryText,
                                             errorState.retryHistory,
                                          )
                                       }
                                       className="vh-chip hover:text-light mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px]"
                                    >
                                       <RefreshCw size={12} /> Retry
                                    </button>
                                 </div>
                              </div>
                           </div>
                        )}
                     </div>
                  )}

                  {/* Sticky Input Bar & Footer */}
                  <div className="border-line shrink-0 space-y-2 border-t px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
                     {!funds.length ? (
                        <p className="text-muted py-1 text-center text-xs">
                           Add at least one fund to start chatting with VestHub
                           AI.
                        </p>
                     ) : view === "chat" ? (
                        <form
                           onSubmit={(e) => {
                              e.preventDefault();
                              sendMessage(input);
                           }}
                           className="flex items-end gap-2"
                        >
                           <textarea
                              ref={inputRef}
                              rows={1}
                              value={input}
                              onChange={(e) => setInput(e.target.value)}
                              onKeyDown={handleKeyDown}
                              maxLength={1200}
                              placeholder={
                                 language === "hinglish"
                                    ? "Apna sawaal poochiye..."
                                    : "Ask about your portfolio..."
                              }
                              className="vh-input hide-scrollbar max-h-28 min-h-[40px] flex-1 resize-none overflow-y-hidden py-2.5 text-xs leading-relaxed sm:text-sm"
                           />
                           {streaming ? (
                              <Tooltip label="Stop generating" side="top">
                                 <button
                                    type="button"
                                    onClick={stopStreaming}
                                    aria-label="Stop generating"
                                    className="border-line bg-surface-raised text-negative hover:bg-negative/10 grid size-10 shrink-0 place-items-center rounded-xl border transition-colors"
                                 >
                                    <Square size={14} fill="currentColor" />
                                 </button>
                              </Tooltip>
                           ) : (
                              <Tooltip label="Send (Enter)" side="top">
                                 <button
                                    type="submit"
                                    disabled={!input.trim()}
                                    aria-label="Send message"
                                    className="vh-button grid size-10 shrink-0 place-items-center rounded-xl p-0 disabled:opacity-45"
                                 >
                                    <Send size={15} />
                                 </button>
                              </Tooltip>
                           )}
                        </form>
                     ) : null}

                     <div className="text-muted flex flex-wrap items-center justify-between gap-2 text-[10px]">
                        <span>
                           Educational only — not SEBI-registered advice.
                        </span>
                        {lastMeta?.model && view === "chat" && (
                           <span className="border-line bg-surface-raised/70 text-light/85 rounded-md border px-1.5 py-0.5 font-medium">
                              {formatModelTier(lastMeta.model)}
                           </span>
                        )}
                     </div>
                  </div>
               </motion.div>
            </motion.div>
         )}
      </AnimatePresence>
   );
};

export default PortfolioChatDrawer;
