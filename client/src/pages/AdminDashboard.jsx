import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
   Shield,
   Users,
   Layers3,
   Wrench,
   Megaphone,
   Activity,
   History,
   LogOut,
   RefreshCw,
   Ban,
   UserCheck,
   ShieldOff,
   Search,
   Sun,
   Moon,
   Loader2,
   CheckCircle2,
   XCircle,
   CalendarClock,
   ChevronLeft,
   ChevronRight,
   ChevronDown,
   X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuthContext } from "../context/AuthContext";
import { useTheme } from "../context/useTheme";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import VestHubLogo from "../components/VestHubLogo";
import Switch from "../components/Switch";
import SelectDropdown from "../components/SelectDropdown";
import Tooltip from "../components/Tooltip";
import {
   getAdminUsersAndStats,
   setUserAccountStatus,
   updateMaintenanceConfig,
   updateBannerConfig,
   addAdminLog,
   subscribeAdminLogs,
} from "../firebase/data";

const BAN_DURATIONS = [
   { id: "24h", label: "24 Hours", hours: 24 },
   { id: "7d", label: "7 Days", hours: 24 * 7 },
   { id: "30d", label: "30 Days", hours: 24 * 30 },
   { id: "perm", label: "Indefinite", hours: null },
];

const OTHER_OPTION = "__other__";

const MAINT_TITLE_OPTIONS = [
   { value: "Scheduled Maintenance", label: "Scheduled Maintenance" },
   { value: "System Upgrade in Progress", label: "System Upgrade in Progress" },
   { value: "NAV & Database Sync", label: "NAV & Database Sync" },
   { value: "Server Maintenance", label: "Server Maintenance" },
   {
      value: "Emergency Security Update",
      label: "Emergency Security Update",
   },
   { value: OTHER_OPTION, label: "Other (Custom title)" },
];

const MAINT_MESSAGES_BY_TITLE = {
   "Scheduled Maintenance": [
      {
         value: "VestHub is currently undergoing scheduled maintenance. Your portfolio and funds are completely safe.",
         label: "Scheduled maintenance — portfolio safe",
      },
      {
         value: "We are performing routine system maintenance to keep VestHub fast and reliable. Please check back shortly.",
         label: "Routine maintenance — back shortly",
      },
      {
         value: "Planned maintenance is underway. All holdings, SIPs, and shared portfolios remain untouched.",
         label: "Planned maintenance — holdings untouched",
      },
      {
         value: "VestHub is temporarily offline for scheduled upkeep. Thank you for your patience.",
         label: "Scheduled upkeep — thanks for patience",
      },
      {
         value: "Our scheduled maintenance window is active right now. Access will resume automatically once complete.",
         label: "Maintenance window active — auto resume",
      },
   ],
   "System Upgrade in Progress": [
      {
         value: "We're upgrading VestHub with faster performance and new improvements. We'll be back online shortly.",
         label: "Upgrading performance & improvements",
      },
      {
         value: "A system upgrade is currently rolling out. Your data is safe and will be ready in a few moments.",
         label: "System upgrade rolling out — data safe",
      },
      {
         value: "VestHub is getting an upgrade for smoother charts and quicker portfolio tracking. Hang tight!",
         label: "Upgrading charts & tracking speed",
      },
      {
         value: "Core platform enhancements are being deployed right now. Thank you for bearing with us.",
         label: "Core enhancements being deployed",
      },
      {
         value: "We're updating VestHub to the latest version. Please check back in a little while.",
         label: "Updating to latest version",
      },
   ],
   "NAV & Database Sync": [
      {
         value: "AMFI NAVs and portfolio records are currently syncing. Latest values will appear as soon as we're back.",
         label: "AMFI NAVs & portfolio syncing",
      },
      {
         value: "We're running a database optimization and NAV history sync. Your fund data is completely secure.",
         label: "Database optimization & NAV sync",
      },
      {
         value: "Historical NAV records and return calculations are being refreshed. Please try again shortly.",
         label: "Refreshing historical NAVs & returns",
      },
      {
         value: "Backend database maintenance is in progress to ensure accurate NAV tracking across all schemes.",
         label: "Database maintenance for accurate NAVs",
      },
      {
         value: "We are syncing latest AMFI scheme updates and shared portfolio records. Back online soon!",
         label: "Syncing AMFI schemes & shared funds",
      },
   ],
   "Server Maintenance": [
      {
         value: "Our servers are undergoing brief maintenance for better stability and speed. We'll be right back.",
         label: "Server stability & speed maintenance",
      },
      {
         value: "Server infrastructure updates are in progress. Your account and investments remain fully protected.",
         label: "Server infrastructure update",
      },
      {
         value: "We're scaling our servers to handle traffic smoothly. Please check back in a few minutes.",
         label: "Scaling servers — back in minutes",
      },
      {
         value: "Temporary server restart and health check is underway. Thank you for your patience.",
         label: "Server restart & health check",
      },
      {
         value: "Cloud server maintenance is currently active. Normal access will resume shortly.",
         label: "Cloud server maintenance active",
      },
   ],
   "Emergency Security Update": [
      {
         value: "We're applying an important security update to keep your VestHub account protected. Back shortly.",
         label: "Important security update — back shortly",
      },
      {
         value: "VestHub is temporarily offline for an urgent security patch. Your funds and data are safe.",
         label: "Urgent security patch — data safe",
      },
      {
         value: "We're reinforcing authentication and data protection layers right now. Thank you for your patience.",
         label: "Reinforcing auth & data protection",
      },
      {
         value: "A critical security maintenance check is underway. Access will be restored as soon as verified.",
         label: "Critical security check underway",
      },
      {
         value: "Temporary lockdown for mandatory security hardening. Your portfolio remains completely safe.",
         label: "Mandatory security hardening",
      },
   ],
};

const DEFAULT_MAINT_MESSAGES = MAINT_MESSAGES_BY_TITLE["Scheduled Maintenance"];

const BANNER_MESSAGE_OPTIONS = [
   {
      value: "AMFI NAV updates may be delayed today due to upstream server load.",
      label: "AMFI NAV updates delayed",
   },
   {
      value: "Scheduled maintenance tonight — brief downtime expected.",
      label: "Scheduled maintenance tonight",
   },
   {
      value: "New 3M & 1Y Candlestick NAV charts are now live on every fund card!",
      label: "New 3M & 1Y charts announcement",
   },
   {
      value: "Market holiday today — latest available NAVs are displayed.",
      label: "Market holiday notice",
   },
   { value: OTHER_OPTION, label: "Other (Custom announcement)" },
];

const HOURS_VALUES = Array.from({ length: 12 }, (_, i) =>
   String(i + 1).padStart(2, "0"),
);
const MINUTE_VALUES = ["00", "15", "30", "45"];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const toLocalIsoDate = (date = new Date()) => {
   const y = date.getFullYear();
   const m = String(date.getMonth() + 1).padStart(2, "0");
   const d = String(date.getDate()).padStart(2, "0");
   return `${y}-${m}-${d}`;
};

const to24Hour = (hourStr, meridiem) => {
   const h = Number(hourStr) % 12;
   return meridiem === "PM" ? h + 12 : h;
};

const isMinuteSlotPast = (hourStr, minStr, meridiem, now = new Date()) => {
   const h24 = to24Hour(hourStr, meridiem);
   const m = Number(minStr);
   if (h24 < now.getHours()) return true;
   if (h24 === now.getHours() && m <= now.getMinutes()) return true;
   return false;
};

const isHourDisabledForToday = (hourStr, meridiem, now = new Date()) =>
   MINUTE_VALUES.every((m) => isMinuteSlotPast(hourStr, m, meridiem, now));

const getNextValidTodaySlot = (now = new Date()) => {
   for (const meridiem of ["AM", "PM"]) {
      for (const hour of HOURS_VALUES) {
         for (const minute of MINUTE_VALUES) {
            if (!isMinuteSlotPast(hour, minute, meridiem, now)) {
               return { hour, minute, meridiem };
            }
         }
      }
   }
   return { hour: "11", minute: "45", meridiem: "PM" };
};

const BrandCalendar = ({ value, minDate, onChange }) => {
   const todayIso = minDate || toLocalIsoDate();
   const initial = value ? new Date(`${value}T00:00:00`) : new Date();
   const [viewYear, setViewYear] = useState(initial.getFullYear());
   const [viewMonth, setViewMonth] = useState(initial.getMonth());

   const minDateObj = new Date(`${todayIso}T00:00:00`);
   const canGoPrev =
      viewYear > minDateObj.getFullYear() ||
      (viewYear === minDateObj.getFullYear() &&
         viewMonth > minDateObj.getMonth());

   const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
   const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
   const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(
      "en-IN",
      { month: "long", year: "numeric" },
   );

   const handlePrev = () => {
      if (!canGoPrev) return;
      if (viewMonth === 0) {
         setViewYear((y) => y - 1);
         setViewMonth(11);
      } else {
         setViewMonth((m) => m - 1);
      }
   };

   const handleNext = () => {
      if (viewMonth === 11) {
         setViewYear((y) => y + 1);
         setViewMonth(0);
      } else {
         setViewMonth((m) => m + 1);
      }
   };

   return (
      <div className="border-line bg-surface-raised/70 rounded-xl border p-3">
         <div className="mb-2.5 flex items-center justify-between">
            <Tooltip label="Previous month" side="top">
               <button
                  type="button"
                  onClick={handlePrev}
                  disabled={!canGoPrev}
                  aria-label="Previous month"
                  className="vh-chip grid size-7 place-items-center p-0 disabled:cursor-not-allowed disabled:opacity-30"
               >
                  <ChevronLeft size={14} />
               </button>
            </Tooltip>
            <span className="text-light text-xs font-semibold">
               {monthLabel}
            </span>
            <Tooltip label="Next month" side="top">
               <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next month"
                  className="vh-chip grid size-7 place-items-center p-0"
               >
                  <ChevronRight size={14} />
               </button>
            </Tooltip>
         </div>

         <div className="text-muted mb-1.5 grid grid-cols-7 text-center text-[10px] font-medium">
            {WEEKDAYS.map((day) => (
               <span key={day}>{day}</span>
            ))}
         </div>

         <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
               <span key={`empty-${idx}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
               const dayNum = i + 1;
               const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
               const isPast = iso < todayIso;
               const isSelected = value === iso;
               const isToday = iso === todayIso;

               return (
                  <button
                     key={iso}
                     type="button"
                     disabled={isPast}
                     onClick={() => onChange(iso)}
                     className={
                        "grid h-8 place-items-center rounded-lg text-xs tabular-nums transition-colors " +
                        (isPast
                           ? "text-muted/30 cursor-not-allowed"
                           : isSelected
                             ? "bg-brand text-dark font-semibold"
                             : isToday
                               ? "border-brand/50 text-brand hover:bg-brand/15 border font-medium"
                               : "text-light hover:bg-surface")
                     }
                  >
                     {dayNum}
                  </button>
               );
            })}
         </div>
      </div>
   );
};

const formatTimeOnly = (value) => {
   if (!value) return "—";
   const date =
      typeof value?.toDate === "function" ? value.toDate() : new Date(value);
   if (Number.isNaN(date.getTime())) return "—";
   return date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
   });
};

const formatLogDateLabel = (dateKey, todayKey, yesterdayKey) => {
   if (dateKey === "unknown") return "Other";
   const parsed = new Date(`${dateKey}T00:00:00`);
   const shortDate = Number.isNaN(parsed.getTime())
      ? dateKey
      : parsed.toLocaleDateString("en-IN", {
           day: "2-digit",
           month: "short",
           year: "numeric",
        });
   if (dateKey === todayKey) return `Today · ${shortDate}`;
   if (dateKey === yesterdayKey) return `Yesterday · ${shortDate}`;
   return shortDate;
};

const formatDateTime = (value) => {
   if (!value) return "—";
   const date =
      typeof value?.toDate === "function" ? value.toDate() : new Date(value);
   if (Number.isNaN(date.getTime())) return "—";
   return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
   });
};

const formatCurrentIstTime = () =>
   new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
   });

const buildExpiryDate = (dayChoice, customDate, hour, minute, meridiem) => {
   if (!dayChoice || !hour || !minute) return null;
   const base = new Date();
   if (dayChoice === "tomorrow") {
      base.setDate(base.getDate() + 1);
   } else if (dayChoice === "custom") {
      if (!customDate) return null;
      const parsed = new Date(`${customDate}T00:00:00`);
      if (Number.isNaN(parsed.getTime())) return null;
      base.setTime(parsed.getTime());
   }
   base.setHours(to24Hour(hour, meridiem), Number(minute), 0, 0);
   return base;
};

const formatEtaLabel = (dayChoice, customDate, hour, minute, meridiem) => {
   if (!dayChoice || !hour || !minute) return "";
   let dayLabel = dayChoice === "today" ? "Today" : "Tomorrow";
   if (dayChoice === "custom") {
      if (!customDate) return "";
      const parsed = new Date(`${customDate}T00:00:00`);
      dayLabel = Number.isNaN(parsed.getTime())
         ? customDate
         : parsed.toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
           });
   }
   return `${dayLabel}, ${hour}:${minute} ${meridiem} IST`;
};

const getEffectiveStatus = (user) => {
   if (user.status === "disabled") return "disabled";
   if (user.status === "banned") {
      const until =
         typeof user.bannedUntil?.toDate === "function"
            ? user.bannedUntil.toDate().getTime()
            : user.bannedUntil
              ? new Date(user.bannedUntil).getTime()
              : null;
      if (!until || until > Date.now()) return "banned";
   }
   return "active";
};

const AdminDashboard = () => {
   const {
      user: adminUser,
      logoutUser,
      maintenance,
      banner,
   } = useAuthContext();
   const { theme, setTheme } = useTheme();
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
   const collapseMotion = reduceMotion
      ? {}
      : {
           initial: { opacity: 0, height: 0 },
           animate: { opacity: 1, height: "auto" },
           exit: { opacity: 0, height: 0 },
           transition: { duration: 0.22, ease },
        };
   const panelMotion = reduceMotion
      ? {}
      : {
           initial: { opacity: 0, y: -6 },
           animate: { opacity: 1, y: 0 },
           exit: { opacity: 0, y: -6 },
           transition: { duration: 0.18, ease },
        };

   const [loadingData, setLoadingData] = useState(true);
   const [users, setUsers] = useState([]);
   const [stats, setStats] = useState({
      totalUsers: 0,
      activeUsers: 0,
      bannedUsers: 0,
      disabledUsers: 0,
      totalFunds: 0,
   });
   const [logs, setLogs] = useState([]);
   const [openLogDate, setOpenLogDate] = useState(() => toLocalIsoDate());

   // Maintenance form state (empty by default)
   const [maintEnabled, setMaintEnabled] = useState(false);
   const [maintTitleChoice, setMaintTitleChoice] = useState("");
   const [maintCustomTitle, setMaintCustomTitle] = useState("");
   const [maintMsgChoice, setMaintMsgChoice] = useState("");
   const [maintCustomMsg, setMaintCustomMsg] = useState("");
   const [etaDay, setEtaDay] = useState(""); // "" | "today" | "tomorrow" | "custom"
   const [etaDate, setEtaDate] = useState("");
   const [etaHour, setEtaHour] = useState(new Date().getHours()); // Default to current hour
   const [etaMinute, setEtaMinute] = useState(
      Math.floor(new Date().getMinutes() / 15) * 15,
   ); // Default to current minute rounded down to nearest 15-min slot
   const [etaMeridiem, setEtaMeridiem] = useState(
      new Date().getHours() >= 12 ? "PM" : "AM",
   ); // Default to AM or PM based on current hour
   const [savingMaint, setSavingMaint] = useState(false);

   // Banner form state (empty by default)
   const [bannerEnabled, setBannerEnabled] = useState(false);
   const [bannerType, setBannerType] = useState("info");
   const [bannerMsgChoice, setBannerMsgChoice] = useState("");
   const [bannerCustomMsg, setBannerCustomMsg] = useState("");
   const [bannerExpDay, setBannerExpDay] = useState("");
   const [bannerExpDate, setBannerExpDate] = useState("");
   const [bannerExpHour, setBannerExpHour] = useState(new Date().getHours());
   const [bannerExpMinute, setBannerExpMinute] = useState(
      Math.floor(new Date().getMinutes() / 15) * 15,
   );
   const [bannerExpMeridiem, setBannerExpMeridiem] = useState(
      new Date().getHours() >= 12 ? "PM" : "AM",
   );
   const [savingBanner, setSavingBanner] = useState(false);

   // User management filter & ban modal state
   const [userQuery, setUserQuery] = useState("");
   const [statusFilter, setStatusFilter] = useState("all");
   const [banTarget, setBanTarget] = useState(null);
   useBodyScrollLock(Boolean(banTarget));
   const [banDuration, setBanDuration] = useState("24h");
   const [banReason, setBanReason] = useState("");
   const [updatingUserUid, setUpdatingUserUid] = useState(null);

   // API Health state
   const [apiChecking, setApiChecking] = useState(false);
   const [apiResults, setApiResults] = useState([]);

   // Sync toggle states with Firestore live state without prefilling empty defaults
   useEffect(() => {
      setMaintEnabled(Boolean(maintenance?.enabled));
   }, [maintenance?.enabled]);

   useEffect(() => {
      setBannerEnabled(Boolean(banner?.enabled));
      if (banner?.type) setBannerType(banner.type);
   }, [banner?.enabled, banner?.type]);

   const loadDashboardData = useCallback(async () => {
      setLoadingData(true);
      try {
         const { users: fetchedUsers, stats: fetchedStats } =
            await getAdminUsersAndStats();
         setUsers(fetchedUsers);
         setStats(fetchedStats);
      } catch (err) {
         console.error("Failed to load admin data:", err);
         toast.error("Could not load admin dashboard data.");
      } finally {
         setLoadingData(false);
      }
   }, []);

   useEffect(() => {
      loadDashboardData();
   }, [loadDashboardData]);

   // Keep Audit Logs live-synced (including auto-expiry events like BANNER_EXPIRED).
   useEffect(() => subscribeAdminLogs(25, setLogs), []);

   const maintMessageOptions = useMemo(() => {
      const dedicated =
         MAINT_MESSAGES_BY_TITLE[maintTitleChoice] || DEFAULT_MAINT_MESSAGES;
      return [
         ...dedicated,
         { value: OTHER_OPTION, label: "Other (Custom message)" },
      ];
   }, [maintTitleChoice]);

   const effectiveMaintTitle =
      maintTitleChoice === OTHER_OPTION ? maintCustomTitle : maintTitleChoice;
   const effectiveMaintMessage =
      maintMsgChoice === OTHER_OPTION ? maintCustomMsg : maintMsgChoice;
   const effectiveEta = formatEtaLabel(
      etaDay,
      etaDate,
      etaHour,
      etaMinute,
      etaMeridiem,
   );

   const effectiveBannerMessage =
      bannerMsgChoice === OTHER_OPTION ? bannerCustomMsg : bannerMsgChoice;
   const effectiveBannerExpiryLabel = formatEtaLabel(
      bannerExpDay,
      bannerExpDate,
      bannerExpHour,
      bannerExpMinute,
      bannerExpMeridiem,
   );

   const resetMaintForm = () => {
      setMaintTitleChoice("");
      setMaintCustomTitle("");
      setMaintMsgChoice("");
      setMaintCustomMsg("");
      setEtaDay("");
      setEtaDate("");
   };

   const resetBannerForm = () => {
      setBannerMsgChoice("");
      setBannerCustomMsg("");
      setBannerExpDay("");
      setBannerExpDate("");
   };

   const handleToggleMaintenance = async (next) => {
      if (next) {
         setMaintEnabled(true);
         resetMaintForm();
         return;
      }

      // If maintenance wasn't actually saved/active in Firestore, just close the draft form.
      if (!maintenance?.enabled) {
         setMaintEnabled(false);
         resetMaintForm();
         return;
      }

      setMaintEnabled(false);
      setSavingMaint(true);
      const offTime = formatCurrentIstTime();
      try {
         await updateMaintenanceConfig({
            enabled: false,
            title: "Maintenance completed",
            message: `Maintenance mode turned off at ${offTime}`,
            eta: "",
         });
         await addAdminLog({
            action: "MAINTENANCE_OFF",
            details: `Maintenance mode turned off at ${offTime}`,
         });
         resetMaintForm();
         toast.success(`Maintenance mode turned off (${offTime})`);
         loadDashboardData();
      } catch {
         toast.error("Failed to turn off maintenance mode.");
      } finally {
         setSavingMaint(false);
      }
   };

   const todayIso = toLocalIsoDate();
   const isTodayEta =
      etaDay === "today" || (etaDay === "custom" && etaDate === todayIso);
   const nowForEta = new Date();
   const isAmDisabled = isTodayEta && nowForEta.getHours() >= 12;

   const hourOptions = HOURS_VALUES.map((h) => ({
      value: h,
      label: h,
      disabled: isTodayEta && isHourDisabledForToday(h, etaMeridiem, nowForEta),
   }));

   const minuteOptions = MINUTE_VALUES.map((m) => ({
      value: m,
      label: m,
      disabled:
         isTodayEta && isMinuteSlotPast(etaHour, m, etaMeridiem, nowForEta),
   }));

   const ensureFutureTimeForToday = (nextDay, nextDate) => {
      const now = new Date();
      const today = toLocalIsoDate(now);
      const checksToday =
         nextDay === "today" || (nextDay === "custom" && nextDate === today);
      if (!checksToday) return;
      if (isMinuteSlotPast(etaHour, etaMinute, etaMeridiem, now)) {
         const slot = getNextValidTodaySlot(now);
         setEtaHour(slot.hour);
         setEtaMinute(slot.minute);
         setEtaMeridiem(slot.meridiem);
      }
   };

   const handleSelectEtaDay = (dayId) => {
      setEtaDay(dayId);
      if (dayId === "custom" && !etaDate) {
         setEtaDate(todayIso);
         ensureFutureTimeForToday("custom", todayIso);
      } else {
         ensureFutureTimeForToday(dayId, etaDate);
      }
   };

   const handleSaveMaintenance = async (e) => {
      e.preventDefault();
      if (!effectiveMaintTitle.trim()) return;
      const etaTimestamp = buildExpiryDate(
         etaDay,
         etaDate,
         etaHour,
         etaMinute,
         etaMeridiem,
      );
      if (etaTimestamp && etaTimestamp.getTime() <= Date.now()) {
         toast.error("Please select a future estimated return time.");
         return;
      }
      setSavingMaint(true);
      try {
         await updateMaintenanceConfig({
            enabled: true,
            title: effectiveMaintTitle.trim(),
            message: effectiveMaintMessage.trim(),
            eta: effectiveEta,
            etaTimestamp,
         });
         await addAdminLog({
            action: "MAINTENANCE_ON",
            details: effectiveEta
               ? `${effectiveMaintTitle.trim()} (ETA: ${effectiveEta})`
               : effectiveMaintTitle.trim(),
         });
         toast.success("Maintenance mode enabled");
         loadDashboardData();
      } catch {
         toast.error("Failed to update maintenance mode.");
      } finally {
         setSavingMaint(false);
      }
   };

   const handleToggleBanner = async (next) => {
      if (next) {
         setBannerEnabled(true);
         resetBannerForm();
         return;
      }

      // If banner wasn't actually saved/active in Firestore, just close the draft form.
      if (!banner?.enabled) {
         setBannerEnabled(false);
         resetBannerForm();
         return;
      }

      setBannerEnabled(false);
      setSavingBanner(true);
      const offTime = formatCurrentIstTime();
      try {
         await updateBannerConfig({
            enabled: false,
            type: bannerType,
            message: "",
         });
         await addAdminLog({
            action: "BANNER_OFF",
            details: `Global banner turned off at ${offTime}`,
         });
         resetBannerForm();
         toast.success(`Announcement banner turned off (${offTime})`);
         loadDashboardData();
      } catch {
         toast.error("Failed to turn off announcement banner.");
      } finally {
         setSavingBanner(false);
      }
   };

   const isTodayBannerExp =
      bannerExpDay === "today" ||
      (bannerExpDay === "custom" && bannerExpDate === todayIso);
   const isBannerAmDisabled = isTodayBannerExp && nowForEta.getHours() >= 12;

   const bannerHourOptions = HOURS_VALUES.map((h) => ({
      value: h,
      label: h,
      disabled:
         isTodayBannerExp &&
         isHourDisabledForToday(h, bannerExpMeridiem, nowForEta),
   }));

   const bannerMinuteOptions = MINUTE_VALUES.map((m) => ({
      value: m,
      label: m,
      disabled:
         isTodayBannerExp &&
         isMinuteSlotPast(bannerExpHour, m, bannerExpMeridiem, nowForEta),
   }));

   const ensureFutureBannerTime = (nextDay, nextDate) => {
      const now = new Date();
      const today = toLocalIsoDate(now);
      const checksToday =
         nextDay === "today" || (nextDay === "custom" && nextDate === today);
      if (!checksToday) return;
      if (
         isMinuteSlotPast(
            bannerExpHour,
            bannerExpMinute,
            bannerExpMeridiem,
            now,
         )
      ) {
         const slot = getNextValidTodaySlot(now);
         setBannerExpHour(slot.hour);
         setBannerExpMinute(slot.minute);
         setBannerExpMeridiem(slot.meridiem);
      }
   };

   const handleSelectBannerExpDay = (dayId) => {
      setBannerExpDay(dayId);
      if (dayId === "custom" && !bannerExpDate) {
         setBannerExpDate(todayIso);
         ensureFutureBannerTime("custom", todayIso);
      } else {
         ensureFutureBannerTime(dayId, bannerExpDate);
      }
   };

   const handleSaveBanner = async (e) => {
      e.preventDefault();
      if (!effectiveBannerMessage.trim()) return;
      const expiresAt = buildExpiryDate(
         bannerExpDay,
         bannerExpDate,
         bannerExpHour,
         bannerExpMinute,
         bannerExpMeridiem,
      );
      if (expiresAt && expiresAt.getTime() <= Date.now()) {
         toast.error("Please select a future expiry time.");
         return;
      }
      setSavingBanner(true);
      try {
         await updateBannerConfig({
            enabled: true,
            type: bannerType,
            message: effectiveBannerMessage.trim(),
            expiresAt,
         });
         await addAdminLog({
            action: "BANNER_ON",
            details: effectiveBannerExpiryLabel
               ? `${effectiveBannerMessage.trim().slice(0, 60)} (Expires: ${effectiveBannerExpiryLabel})`
               : effectiveBannerMessage.trim().slice(0, 80),
         });
         toast.success("Announcement banner enabled");
         loadDashboardData();
      } catch {
         toast.error("Failed to update announcement banner.");
      } finally {
         setSavingBanner(false);
      }
   };

   const handleConfirmBan = async (e) => {
      e.preventDefault();
      if (!banTarget) return;
      setUpdatingUserUid(banTarget.id);
      try {
         const preset = BAN_DURATIONS.find((d) => d.id === banDuration);
         const bannedUntil =
            preset?.hours != null
               ? new Date(Date.now() + preset.hours * 3_600_000)
               : null;

         await setUserAccountStatus(banTarget.id, {
            status: "banned",
            banReason: banReason || "Temporarily suspended by administrator",
            bannedUntil,
         });
         await addAdminLog({
            action: "USER_BANNED",
            targetUid: banTarget.id,
            targetEmail: banTarget.email || null,
            details: `${preset?.label || "Custom"} · ${banReason || "No reason"}`,
         });
         toast.success(`Suspended ${banTarget.email || banTarget.id}`);
         setBanTarget(null);
         setBanReason("");
         loadDashboardData();
      } catch {
         toast.error("Failed to ban user.");
      } finally {
         setUpdatingUserUid(null);
      }
   };

   const handleQuickStatus = async (targetUser, status) => {
      setUpdatingUserUid(targetUser.id);
      try {
         await setUserAccountStatus(targetUser.id, {
            status,
            banReason:
               status === "disabled" ? "Account disabled by administrator" : "",
            bannedUntil: null,
         });
         await addAdminLog({
            action:
               status === "disabled" ? "USER_DISABLED" : "USER_REACTIVATED",
            targetUid: targetUser.id,
            targetEmail: targetUser.email || null,
            details:
               status === "disabled"
                  ? "Login disabled (data preserved)"
                  : "Access restored",
         });
         toast.success(
            status === "disabled"
               ? `Disabled login for ${targetUser.email || targetUser.id}`
               : `Restored access for ${targetUser.email || targetUser.id}`,
         );
         loadDashboardData();
      } catch {
         toast.error("Failed to update user status.");
      } finally {
         setUpdatingUserUid(null);
      }
   };

   const handleCheckApis = async () => {
      setApiChecking(true);
      const listUrl = import.meta.env.VITE_NAV_DATA_API;
      const explicitHistory = import.meta.env.VITE_NAV_HISTORY_API;

      let historyBase = explicitHistory;
      if (!historyBase && listUrl) {
         const u = new URL(listUrl);
         u.pathname = u.pathname.replace(/getList$/i, "history");
         u.search = "";
         historyBase = u.toString();
      }

      const today = new Date();
      const to = today.toISOString().slice(0, 10);
      const from30 = new Date(today.getTime() - 30 * 86_400_000)
         .toISOString()
         .slice(0, 10);
      const from365 = new Date(today.getTime() - 365 * 86_400_000)
         .toISOString()
         .slice(0, 10);

      const probes = [
         { name: "MyNAV List (getList)", url: listUrl },
         {
            name: "History 1M (MFAPI / AMFI fallback)",
            url: historyBase
               ? `${historyBase}?codes=122639&from=${from30}&to=${to}`
               : null,
         },
         {
            name: "History 1Y (MFAPI)",
            url: historyBase
               ? `${historyBase}?codes=122639&from=${from365}&to=${to}`
               : null,
         },
      ];

      const results = await Promise.all(
         probes.map(async (probe) => {
            if (!probe.url) {
               return {
                  name: probe.name,
                  ok: false,
                  status: "N/A",
                  ms: 0,
                  meta: "Env URL not configured",
               };
            }
            const start = performance.now();
            try {
               const res = await fetch(probe.url);
               const ms = Math.round(performance.now() - start);
               const json = await res.json().catch(() => ({}));
               return {
                  name: probe.name,
                  ok: res.ok,
                  status: res.status,
                  ms,
                  meta: json?.meta?.source
                     ? `${json.meta.source}${json.meta.cache ? ` · ${json.meta.cache}` : ""}`
                     : "OK",
               };
            } catch (err) {
               return {
                  name: probe.name,
                  ok: false,
                  status: "ERR",
                  ms: Math.round(performance.now() - start),
                  meta: err?.message || "Network error",
               };
            }
         }),
      );

      setApiResults(results);
      setApiChecking(false);
   };

   const filteredUsers = useMemo(() => {
      const q = userQuery.trim().toLowerCase();
      return users
         .filter((u) => {
            const eff = getEffectiveStatus(u);
            if (statusFilter !== "all" && eff !== statusFilter) return false;
            if (!q) return true;
            return (
               String(u.email || "")
                  .toLowerCase()
                  .includes(q) ||
               String(u.name || "")
                  .toLowerCase()
                  .includes(q) ||
               String(u.id || "")
                  .toLowerCase()
                  .includes(q)
            );
         })
         .sort((a, b) =>
            String(a.email || "").localeCompare(String(b.email || "")),
         );
   }, [users, userQuery, statusFilter]);

   const groupedLogs = useMemo(() => {
      const todayKey = toLocalIsoDate();
      const yest = new Date();
      yest.setDate(yest.getDate() - 1);
      const yesterdayKey = toLocalIsoDate(yest);

      const map = new Map();
      for (const log of logs) {
         const raw = log.createdAt;
         const date =
            typeof raw?.toDate === "function"
               ? raw.toDate()
               : raw
                 ? new Date(raw)
                 : null;
         const dateKey =
            date && !Number.isNaN(date.getTime())
               ? toLocalIsoDate(date)
               : "unknown";
         if (!map.has(dateKey)) {
            map.set(dateKey, {
               dateKey,
               label: formatLogDateLabel(dateKey, todayKey, yesterdayKey),
               items: [],
            });
         }
         map.get(dateKey).items.push(log);
      }
      return [...map.values()];
   }, [logs]);

   const statCards = [
      { label: "Total users", value: stats.totalUsers, icon: Users },
      { label: "Active", value: stats.activeUsers, icon: UserCheck },
      { label: "Temp banned", value: stats.bannedUsers, icon: Ban },
      { label: "Disabled", value: stats.disabledUsers, icon: ShieldOff },
      { label: "Total funds", value: stats.totalFunds, icon: Layers3 },
   ];

   // This function take log.action and returns a color class for it.
   const getLogActionColor = (action) => {
      const mapping = {
         MAINTENANCE_ON: "bg-sky-500/30",
         MAINTENANCE_OFF: "bg-sky-500/30",
         BANNER_ON: "bg-purple-500/30",
         BANNER_OFF: "bg-purple-500/30",
         BANNER_EXPIRED: "bg-purple-500/30",
         USER_BANNED: "bg-rose-500/50",
         USER_DISABLED: "bg-rose-500/50",
         USER_REACTIVATED: "bg-green-500/50",
      };
      return mapping[action] || "bg-surface";
   };

   return (
      <div className="bg-dark text-light min-h-dvh">
         {/* Top Admin Bar */}
         <header className="border-line bg-nav/95 sticky top-0 z-30 border-b backdrop-blur-xl">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
               <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                  <VestHubLogo compact />
                  <span className="bg-brand/12 text-brand border-brand/25 inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold sm:rounded-lg sm:px-2.5 sm:py-1 sm:text-xs">
                     <Shield size={11} className="sm:size-3" />
                     <span className="sm:hidden">Admin</span>
                     <span className="hidden sm:inline">Admin Console</span>
                  </span>
               </div>

               <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                  <button
                     type="button"
                     onClick={loadDashboardData}
                     disabled={loadingData}
                     className="vh-chip hover:text-light inline-flex items-center gap-1.5 text-xs"
                  >
                     <RefreshCw
                        size={14}
                        className={loadingData ? "animate-spin" : ""}
                     />
                     <span className="hidden sm:inline">Refresh</span>
                  </button>

                  <Tooltip
                     label={
                        theme === "light"
                           ? "Switch to dark mode"
                           : "Switch to light mode"
                     }
                     side="bottom"
                  >
                     <button
                        type="button"
                        onClick={() =>
                           setTheme(theme === "light" ? "dark" : "light")
                        }
                        aria-label="Toggle theme"
                        className="vh-chip hover:text-light inline-flex items-center gap-1.5 text-xs"
                     >
                        {theme === "light" ? (
                           <Moon size={14} />
                        ) : (
                           <Sun size={14} />
                        )}
                     </button>
                  </Tooltip>

                  <button
                     type="button"
                     onClick={logoutUser}
                     className="vh-chip text-vh-red inline-flex items-center gap-1.5 border-rose-500/25 bg-rose-500/10 text-xs hover:bg-rose-500/20"
                  >
                     <LogOut size={14} />
                     <span className="hidden sm:inline">Sign out</span>
                  </button>
               </div>
            </div>
         </header>

         {/* Main Content */}
         <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
            <motion.div {...fadeUp(0)}>
               <p className="vh-label mb-1">System control</p>
               <h1 className="vh-heading text-2xl sm:text-3xl">
                  Admin dashboard
               </h1>
               <p className="vh-subtitle mt-1 text-xs sm:text-sm">
                  Signed in as {adminUser?.email}
               </p>
            </motion.div>

            {/* Stats Row */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
               {statCards.map(({ label, value, icon: Icon }, idx) => (
                  <motion.div
                     key={label}
                     {...fadeUp(0.04 + idx * 0.03)}
                     whileHover={reduceMotion ? undefined : { y: -2 }}
                     className="vh-panel p-4 transition-colors"
                  >
                     <div className="flex items-center justify-between">
                        <span className="text-muted text-xs">{label}</span>
                        <Icon size={16} className="text-muted" />
                     </div>
                     <p className="mt-2 text-2xl font-bold tabular-nums">
                        {loadingData ? "—" : value}
                     </p>
                  </motion.div>
               ))}
            </div>

            {/* Maintenance & Banner Controls */}
            <div className="grid gap-5 lg:grid-cols-2">
               {/* Maintenance Mode */}
               <motion.form
                  {...fadeUp(0.1)}
                  onSubmit={handleSaveMaintenance}
                  className="vh-panel min-w-0 space-y-4 self-start p-5"
               >
                  <div className="flex items-center justify-between gap-3">
                     <div className="flex items-center gap-2.5">
                        <span className="bg-brand/12 text-brand flex size-9 shrink-0 items-center justify-center rounded-xl">
                           <Wrench size={17} />
                        </span>
                        <div>
                           <h2
                              id="maint-switch-label"
                              className="text-base font-semibold"
                           >
                              Maintenance Mode
                           </h2>
                           <p className="text-muted text-xs">
                              {maintEnabled
                                 ? "Configure message and save to activate"
                                 : "Off — toggle ON to schedule or enable"}
                           </p>
                        </div>
                     </div>
                     <Switch
                        checked={maintEnabled}
                        disabled={savingMaint}
                        onToggle={handleToggleMaintenance}
                        labelledBy="maint-switch-label"
                     />
                  </div>

                  <AnimatePresence initial={false}>
                     {maintEnabled && (
                        <motion.div
                           {...panelMotion}
                           className="border-line space-y-3 border-t pt-4"
                        >
                           <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                 <label className="text-muted text-xs">
                                    Title <span className="text-vh-red">*</span>
                                 </label>
                                 {maintTitleChoice !== OTHER_OPTION && (
                                    <button
                                       type="button"
                                       onClick={() =>
                                          setMaintTitleChoice(OTHER_OPTION)
                                       }
                                       className="text-brand text-xs font-medium hover:underline"
                                    >
                                       Other
                                    </button>
                                 )}
                              </div>
                              {/* Title Dropdown */}
                              <SelectDropdown
                                 ariaLabel="Select maintenance title"
                                 options={MAINT_TITLE_OPTIONS}
                                 value={maintTitleChoice}
                                 defaultValue="Select a famous title"
                                 onChange={(nextTitle) => {
                                    setMaintTitleChoice(nextTitle);
                                    if (maintMsgChoice !== OTHER_OPTION) {
                                       setMaintMsgChoice("");
                                    }
                                 }}
                              />
                              {/* Custom Title Input */}
                              {maintTitleChoice === OTHER_OPTION && (
                                 <input
                                    value={maintCustomTitle}
                                    onChange={(e) =>
                                       setMaintCustomTitle(e.target.value)
                                    }
                                    placeholder="Enter custom maintenance title"
                                    className="vh-input w-full text-sm"
                                 />
                              )}
                           </div>

                           {/* Message Input */}
                           <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                 <label className="text-muted text-xs">
                                    Message (optional)
                                 </label>
                                 {maintMsgChoice !== OTHER_OPTION &&
                                    Boolean(effectiveMaintTitle.trim()) && (
                                       <button
                                          type="button"
                                          onClick={() =>
                                             setMaintMsgChoice(OTHER_OPTION)
                                          }
                                          className="text-brand text-xs font-medium hover:underline"
                                       >
                                          Other
                                       </button>
                                    )}
                              </div>
                              {/* Message Select Dropdown */}
                              <SelectDropdown
                                 ariaLabel="Select maintenance message"
                                 options={maintMessageOptions}
                                 value={maintMsgChoice}
                                 defaultValue={
                                    effectiveMaintTitle.trim()
                                       ? "Select a preset message"
                                       : "Select a title first"
                                 }
                                 disabled={!effectiveMaintTitle.trim()}
                                 onChange={setMaintMsgChoice}
                              />
                              {/* Custom Message Input */}
                              {maintMsgChoice === OTHER_OPTION && (
                                 <textarea
                                    rows={2}
                                    value={maintCustomMsg}
                                    onChange={(e) =>
                                       setMaintCustomMsg(e.target.value)
                                    }
                                    placeholder="Enter custom maintenance message..."
                                    className="vh-input w-full py-2 text-sm"
                                 />
                              )}
                           </div>

                           {/* Brand-influenced Day & Time Selector for Estimated Return */}
                           <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                 <label className="text-muted flex items-center gap-1.5 text-xs">
                                    <CalendarClock size={13} />
                                    Estimated Return (optional)
                                 </label>

                                 {/* Clear Button if etaDay is selected */}
                                 {etaDay && (
                                    <button
                                       type="button"
                                       onClick={() => {
                                          setEtaDay("");
                                          setEtaDate("");
                                       }}
                                       className="text-muted hover:text-light inline-flex items-center gap-1 text-xs"
                                    >
                                       <X size={12} /> Clear
                                    </button>
                                 )}
                              </div>

                              {/* Day Options: today, tomorrow, custom */}
                              <div className="flex flex-wrap gap-2">
                                 {[
                                    ["today", "Today"],
                                    ["tomorrow", "Tomorrow"],
                                    ["custom", "Pick day"],
                                 ].map(([id, label]) => (
                                    <button
                                       key={id}
                                       type="button"
                                       onClick={() => handleSelectEtaDay(id)}
                                       className={
                                          etaDay === id
                                             ? "vh-chip-active text-xs"
                                             : "vh-chip text-xs"
                                       }
                                    >
                                       {label}
                                    </button>
                                 ))}
                              </div>

                              {etaDay === "custom" && (
                                 <BrandCalendar
                                    value={etaDate}
                                    minDate={todayIso}
                                    onChange={(picked) => {
                                       setEtaDate(picked);
                                       ensureFutureTimeForToday(
                                          "custom",
                                          picked,
                                       );
                                    }}
                                 />
                              )}

                              {etaDay && (
                                 <div className="grid grid-cols-3 gap-2">
                                    <SelectDropdown
                                       ariaLabel="Return hour"
                                       options={hourOptions}
                                       value={etaHour}
                                       onChange={(nextHour) => {
                                          setEtaHour(nextHour);
                                          if (
                                             isTodayEta &&
                                             isMinuteSlotPast(
                                                nextHour,
                                                etaMinute,
                                                etaMeridiem,
                                             )
                                          ) {
                                             const validMin =
                                                MINUTE_VALUES.find(
                                                   (m) =>
                                                      !isMinuteSlotPast(
                                                         nextHour,
                                                         m,
                                                         etaMeridiem,
                                                      ),
                                                );
                                             if (validMin)
                                                setEtaMinute(validMin);
                                          }
                                       }}
                                    />
                                    <SelectDropdown
                                       ariaLabel="Return minute"
                                       options={minuteOptions}
                                       value={etaMinute}
                                       onChange={setEtaMinute}
                                    />
                                    <div className="border-line bg-surface-raised flex h-12 overflow-hidden rounded-xl border p-1">
                                       {["AM", "PM"].map((m) => {
                                          const disabled =
                                             m === "AM" && isAmDisabled;
                                          return (
                                             <button
                                                key={m}
                                                type="button"
                                                disabled={disabled}
                                                onClick={() => {
                                                   setEtaMeridiem(m);
                                                   if (
                                                      isTodayEta &&
                                                      isMinuteSlotPast(
                                                         etaHour,
                                                         etaMinute,
                                                         m,
                                                      )
                                                   ) {
                                                      const slot =
                                                         getNextValidTodaySlot();
                                                      setEtaHour(slot.hour);
                                                      setEtaMinute(slot.minute);
                                                      setEtaMeridiem(
                                                         slot.meridiem,
                                                      );
                                                   }
                                                }}
                                                className={
                                                   "flex-1 rounded-lg text-xs font-semibold transition-colors " +
                                                   (disabled
                                                      ? "text-muted/35 cursor-not-allowed"
                                                      : etaMeridiem === m
                                                        ? "bg-brand text-dark"
                                                        : "text-muted hover:text-light")
                                                }
                                             >
                                                {m}
                                             </button>
                                          );
                                       })}
                                    </div>
                                 </div>
                              )}

                              {effectiveEta && (
                                 <p className="text-brand text-xs font-medium">
                                    ETA Preview: {effectiveEta}
                                 </p>
                              )}
                           </div>

                           <button
                              type="submit"
                              disabled={
                                 savingMaint || !effectiveMaintTitle.trim()
                              }
                              className="vh-button inline-flex items-center gap-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                           >
                              {savingMaint && (
                                 <Loader2 size={14} className="animate-spin" />
                              )}
                              Save maintenance settings
                           </button>
                        </motion.div>
                     )}
                  </AnimatePresence>
               </motion.form>

               {/* Global Notice Banner */}
               <motion.form
                  {...fadeUp(0.14)}
                  onSubmit={handleSaveBanner}
                  className="vh-panel min-w-0 space-y-4 self-start p-5"
               >
                  <div className="flex items-center justify-between gap-3">
                     <div className="flex items-center gap-2.5">
                        <span className="bg-brand/12 text-brand flex size-9 shrink-0 items-center justify-center rounded-xl">
                           <Megaphone size={17} />
                        </span>
                        <div>
                           <h2
                              id="banner-switch-label"
                              className="text-base font-semibold"
                           >
                              Global Notice Banner
                           </h2>
                           <p className="text-muted text-xs">
                              {bannerEnabled
                                 ? banner?.expiresAt
                                    ? `Auto-expires: ${formatDateTime(banner.expiresAt)}`
                                    : "Select or write announcement and save"
                                 : "Off — toggle ON to publish an announcement"}
                           </p>
                        </div>
                     </div>
                     <Switch
                        checked={bannerEnabled}
                        disabled={savingBanner}
                        onToggle={handleToggleBanner}
                        labelledBy="banner-switch-label"
                     />
                  </div>

                  <AnimatePresence initial={false}>
                     {bannerEnabled && (
                        <motion.div
                           {...panelMotion}
                           className="border-line space-y-3 border-t pt-4"
                        >
                           <div>
                              <label className="text-muted mb-1 block text-xs">
                                 Banner Type
                              </label>
                              <div className="flex gap-2">
                                 {["info", "warning"].map((t) => (
                                    <button
                                       key={t}
                                       type="button"
                                       onClick={() => setBannerType(t)}
                                       className={
                                          bannerType === t
                                             ? "vh-chip-active capitalize"
                                             : "vh-chip capitalize"
                                       }
                                    >
                                       {t}
                                    </button>
                                 ))}
                              </div>
                           </div>

                           <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                 <label className="text-muted text-xs">
                                    Announcement Message{" "}
                                    <span className="text-vh-red">*</span>
                                 </label>
                                 {bannerMsgChoice !== OTHER_OPTION && (
                                    <button
                                       type="button"
                                       onClick={() =>
                                          setBannerMsgChoice(OTHER_OPTION)
                                       }
                                       className="text-brand text-xs font-medium hover:underline"
                                    >
                                       Other
                                    </button>
                                 )}
                              </div>
                              <SelectDropdown
                                 ariaLabel="Select announcement message"
                                 options={BANNER_MESSAGE_OPTIONS}
                                 value={bannerMsgChoice}
                                 defaultValue="Select a famous announcement"
                                 onChange={setBannerMsgChoice}
                              />
                              {bannerMsgChoice === OTHER_OPTION && (
                                 <textarea
                                    rows={2}
                                    value={bannerCustomMsg}
                                    onChange={(e) =>
                                       setBannerCustomMsg(e.target.value)
                                    }
                                    placeholder="e.g. AMFI NAV updates may be delayed today."
                                    className="vh-input w-full py-2 text-sm"
                                 />
                              )}
                           </div>

                           {/* Banner Auto-Expiry Day & Time Selector */}
                           <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                 <label className="text-muted flex items-center gap-1.5 text-xs">
                                    <CalendarClock size={13} />
                                    Auto-Expiry Time (optional)
                                 </label>
                                 {bannerExpDay && (
                                    <button
                                       type="button"
                                       onClick={() => {
                                          setBannerExpDay("");
                                          setBannerExpDate("");
                                       }}
                                       className="text-muted hover:text-light inline-flex items-center gap-1 text-xs"
                                    >
                                       <X size={12} /> Clear
                                    </button>
                                 )}
                              </div>

                              <div className="flex flex-wrap gap-2">
                                 {[
                                    ["today", "Today"],
                                    ["tomorrow", "Tomorrow"],
                                    ["custom", "Pick day"],
                                 ].map(([id, label]) => (
                                    <button
                                       key={id}
                                       type="button"
                                       onClick={() =>
                                          handleSelectBannerExpDay(id)
                                       }
                                       className={
                                          bannerExpDay === id
                                             ? "vh-chip-active text-xs"
                                             : "vh-chip text-xs"
                                       }
                                    >
                                       {label}
                                    </button>
                                 ))}
                              </div>

                              {bannerExpDay === "custom" && (
                                 <BrandCalendar
                                    value={bannerExpDate}
                                    minDate={todayIso}
                                    onChange={(picked) => {
                                       setBannerExpDate(picked);
                                       ensureFutureBannerTime("custom", picked);
                                    }}
                                 />
                              )}

                              {bannerExpDay && (
                                 <div className="grid grid-cols-3 gap-2">
                                    <SelectDropdown
                                       ariaLabel="Expiry hour"
                                       options={bannerHourOptions}
                                       value={bannerExpHour}
                                       onChange={(nextHour) => {
                                          setBannerExpHour(nextHour);
                                          if (
                                             isTodayBannerExp &&
                                             isMinuteSlotPast(
                                                nextHour,
                                                bannerExpMinute,
                                                bannerExpMeridiem,
                                             )
                                          ) {
                                             const validMin =
                                                MINUTE_VALUES.find(
                                                   (m) =>
                                                      !isMinuteSlotPast(
                                                         nextHour,
                                                         m,
                                                         bannerExpMeridiem,
                                                      ),
                                                );
                                             if (validMin)
                                                setBannerExpMinute(validMin);
                                          }
                                       }}
                                    />
                                    <SelectDropdown
                                       ariaLabel="Expiry minute"
                                       options={bannerMinuteOptions}
                                       value={bannerExpMinute}
                                       onChange={setBannerExpMinute}
                                    />
                                    <div className="border-line bg-surface-raised flex h-12 overflow-hidden rounded-xl border p-1">
                                       {["AM", "PM"].map((m) => {
                                          const disabled =
                                             m === "AM" && isBannerAmDisabled;
                                          return (
                                             <button
                                                key={m}
                                                type="button"
                                                disabled={disabled}
                                                onClick={() => {
                                                   setBannerExpMeridiem(m);
                                                   if (
                                                      isTodayBannerExp &&
                                                      isMinuteSlotPast(
                                                         bannerExpHour,
                                                         bannerExpMinute,
                                                         m,
                                                      )
                                                   ) {
                                                      const slot =
                                                         getNextValidTodaySlot();
                                                      setBannerExpHour(
                                                         slot.hour,
                                                      );
                                                      setBannerExpMinute(
                                                         slot.minute,
                                                      );
                                                      setBannerExpMeridiem(
                                                         slot.meridiem,
                                                      );
                                                   }
                                                }}
                                                className={
                                                   "flex-1 rounded-lg text-xs font-semibold transition-colors " +
                                                   (disabled
                                                      ? "text-muted/35 cursor-not-allowed"
                                                      : bannerExpMeridiem === m
                                                        ? "bg-brand text-dark"
                                                        : "text-muted hover:text-light")
                                                }
                                             >
                                                {m}
                                             </button>
                                          );
                                       })}
                                    </div>
                                 </div>
                              )}

                              {effectiveBannerExpiryLabel && (
                                 <p className="text-brand text-xs font-medium">
                                    Expires: {effectiveBannerExpiryLabel}
                                 </p>
                              )}
                           </div>

                           <button
                              type="submit"
                              disabled={
                                 savingBanner || !effectiveBannerMessage.trim()
                              }
                              className="vh-button inline-flex items-center gap-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                           >
                              {savingBanner && (
                                 <Loader2 size={14} className="animate-spin" />
                              )}
                              Save announcement
                           </button>
                        </motion.div>
                     )}
                  </AnimatePresence>
               </motion.form>
            </div>

            {/* MyNAV API Health Checker */}
            <motion.section
               {...fadeUp(0.18)}
               className="vh-panel space-y-4 p-5"
            >
               <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                     <span className="bg-brand/12 text-brand flex size-9 items-center justify-center rounded-xl">
                        <Activity size={17} />
                     </span>
                     <div>
                        <h2 className="text-base font-semibold">
                           MyNAV API Health
                        </h2>
                        <p className="text-muted text-xs">
                           Test live latency and cache status for NAV endpoints
                        </p>
                     </div>
                  </div>
                  <button
                     type="button"
                     onClick={handleCheckApis}
                     disabled={apiChecking}
                     className="vh-chip hover:text-light inline-flex items-center gap-2 text-xs font-medium"
                  >
                     {apiChecking ? (
                        <Loader2 size={14} className="animate-spin" />
                     ) : (
                        <Activity size={14} />
                     )}
                     {apiChecking ? "Checking..." : "Run health check"}
                  </button>
               </div>

               {apiResults.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-3">
                     {apiResults.map((res) => (
                        <div
                           key={res.name}
                           className="border-line bg-surface-raised/60 rounded-xl border p-3.5 text-xs"
                        >
                           <div className="flex items-center justify-between gap-2">
                              <span className="text-light font-semibold">
                                 {res.name}
                              </span>
                              {res.ok ? (
                                 <CheckCircle2
                                    size={15}
                                    className="text-positive shrink-0"
                                 />
                              ) : (
                                 <XCircle
                                    size={15}
                                    className="text-negative shrink-0"
                                 />
                              )}
                           </div>
                           <p className="text-muted mt-1.5 tabular-nums">
                              HTTP {res.status} · {res.ms}ms
                           </p>
                           <p className="text-muted mt-0.5 truncate">
                              {res.meta}
                           </p>
                        </div>
                     ))}
                  </div>
               )}
            </motion.section>

            {/* User Management */}
            <motion.section
               {...fadeUp(0.22)}
               className="vh-panel space-y-4 p-5"
            >
               <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                     <h2 className="text-base font-semibold">Users</h2>
                     <p className="text-muted text-xs">
                        Temporarily ban or disable login without deleting user
                        funds
                     </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                     {["all", "active", "banned", "disabled"].map((s) => (
                        <button
                           key={s}
                           type="button"
                           onClick={() => setStatusFilter(s)}
                           className={
                              statusFilter === s
                                 ? "vh-chip-active text-xs capitalize"
                                 : "vh-chip text-xs capitalize"
                           }
                        >
                           {s}
                        </button>
                     ))}
                  </div>
               </div>

               <div className="relative">
                  <Search
                     size={15}
                     className="text-muted pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
                  />
                  <input
                     value={userQuery}
                     onChange={(e) => setUserQuery(e.target.value)}
                     placeholder="Search by email, name, or UID"
                     className="vh-input w-full pl-10 text-sm"
                  />
               </div>

               <div className="divide-line divide-y">
                  {filteredUsers.map((u) => {
                     const effStatus = getEffectiveStatus(u);
                     const busy = updatingUserUid === u.id;
                     const isSelf = u.id === adminUser?.uid;

                     return (
                        <div
                           key={u.id}
                           className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"
                        >
                           <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                 <span className="text-light font-medium [overflow-wrap:anywhere]">
                                    {u.email || "No email"}
                                 </span>
                                 <span
                                    className={
                                       "rounded-lg px-2 py-0.5 text-[11px] font-semibold capitalize " +
                                       (effStatus === "active"
                                          ? "bg-positive/12 text-positive"
                                          : effStatus === "banned"
                                            ? "bg-amber-500/15 text-amber-400"
                                            : "bg-negative/12 text-negative")
                                    }
                                 >
                                    {effStatus}
                                 </span>
                              </div>
                              <p className="text-muted mt-0.5 text-xs">
                                 {u.name || "Unnamed"} · {u.fundCount || 0}{" "}
                                 funds · {u.provider || "email"}
                                 {effStatus === "banned" && u.bannedUntil
                                    ? ` · Until ${formatDateTime(u.bannedUntil)}`
                                    : ""}
                              </p>
                           </div>

                           {!isSelf && (
                              <div className="flex flex-wrap items-center gap-2">
                                 {effStatus !== "active" ? (
                                    <button
                                       type="button"
                                       disabled={busy}
                                       onClick={() =>
                                          handleQuickStatus(u, "active")
                                       }
                                       className="vh-chip text-positive hover:border-positive/40 inline-flex items-center gap-1.5 text-xs"
                                    >
                                       <UserCheck size={13} />
                                       Restore
                                    </button>
                                 ) : (
                                    <>
                                       <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() => setBanTarget(u)}
                                          className="vh-chip inline-flex items-center gap-1.5 text-xs text-amber-400 hover:border-amber-400/40"
                                       >
                                          <Ban size={13} />
                                          Temp ban
                                       </button>
                                       <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() =>
                                             handleQuickStatus(u, "disabled")
                                          }
                                          className="vh-chip text-vh-red inline-flex items-center gap-1.5 border-rose-500/25 bg-rose-500/10 text-xs hover:bg-rose-500/20"
                                       >
                                          <ShieldOff size={13} />
                                          Disable
                                       </button>
                                    </>
                                 )}
                              </div>
                           )}
                        </div>
                     );
                  })}

                  {!loadingData && filteredUsers.length === 0 && (
                     <p className="text-muted py-6 text-center text-sm">
                        No matching users found.
                     </p>
                  )}
               </div>
            </motion.section>

            {/* Audit Log */}
            <motion.section
               {...fadeUp(0.26)}
               className="vh-panel space-y-4 p-5"
            >
               <div className="flex items-center gap-2.5">
                  <span className="bg-brand/12 text-brand flex size-9 items-center justify-center rounded-xl">
                     <History size={17} />
                  </span>
                  <div>
                     <h2 className="text-base font-semibold">
                        Admin Audit Log
                     </h2>
                     <p className="text-muted text-xs">
                        Recent administrative actions
                     </p>
                  </div>
               </div>

               {/* Log items */}
               <div className="max-h-[28rem] space-y-2.5 overflow-y-auto text-xs [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {groupedLogs.map((group) => {
                     const isOpen = openLogDate === group.dateKey; // Check if this group is currently open

                     return (
                        <div
                           key={group.dateKey}
                           className="border-line bg-surface-raised/40 rounded-xl border"
                        >
                           {/* Group header */}
                           <button
                              type="button"
                              onClick={() =>
                                 setOpenLogDate((prev) =>
                                    prev === group.dateKey
                                       ? null
                                       : group.dateKey,
                                 )
                              }
                              aria-expanded={isOpen}
                              className={
                                 "bg-surface-raised/95 hover:bg-surface-raised sticky top-0 z-10 flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left backdrop-blur-xs transition-colors " +
                                 (isOpen ? "rounded-t-xl" : "rounded-xl")
                              }
                           >
                              {/* Group header content */}
                              <div className="flex items-center gap-2">
                                 <span className="text-light font-semibold">
                                    {group.label}
                                 </span>
                                 <span className="bg-surface text-muted rounded-md px-2 py-0.5 text-[11px] tabular-nums">
                                    {group.items.length}
                                 </span>
                              </div>
                              <ChevronDown
                                 size={15}
                                 className={
                                    "text-muted shrink-0 transition-transform duration-150 " +
                                    (isOpen ? "rotate-180" : "")
                                 }
                              />
                           </button>

                           <AnimatePresence initial={false}>
                              {isOpen && (
                                 <motion.div
                                    {...collapseMotion}
                                    className="border-line divide-line max-h-56 divide-y overflow-y-auto border-t px-3.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                                 >
                                    {group.items.map((log) => (
                                       <div
                                          key={log.id}
                                          className="flex flex-col gap-2 py-2.5 md:flex-row md:items-center md:justify-between"
                                       >
                                          {/* Log entry content */}
                                          <div className="flex min-w-0 flex-wrap items-center gap-1 [overflow-wrap:anywhere]">
                                             <span
                                                className={`text-light mr-1 rounded-md ${getLogActionColor(log.action)} px-1.5 py-0.5 font-semibold`}
                                             >
                                                {log.action}
                                             </span>

                                             {log.targetEmail && (
                                                <span className="text-brand break-all">
                                                   {log.targetEmail}
                                                </span>
                                             )}

                                             <span className="text-muted">
                                                {log.details}
                                             </span>
                                          </div>

                                          {/* Timestamp of each log entry */}
                                          <span className="text-cyan-500 shrink-0 tabular-nums">
                                             {formatTimeOnly(log.createdAt)}
                                          </span>
                                       </div>
                                    ))}
                                 </motion.div>
                              )}
                           </AnimatePresence>
                        </div>
                     );
                  })}
                  {!loadingData && logs.length === 0 && (
                     <p className="text-muted py-4 text-center">
                        No audit logs yet.
                     </p>
                  )}
               </div>
            </motion.section>
         </main>

         {/* Temp Ban Modal */}
         <AnimatePresence>
            {banTarget && (
               <motion.div
                  initial={reduceMotion ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={reduceMotion ? undefined : { opacity: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.16 }}
                  className="fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/75 p-4 backdrop-blur-sm"
               >
                  <motion.form
                     initial={
                        reduceMotion
                           ? false
                           : { opacity: 0, scale: 0.95, y: 12 }
                     }
                     animate={{ opacity: 1, scale: 1, y: 0 }}
                     exit={
                        reduceMotion
                           ? undefined
                           : { opacity: 0, scale: 0.96, y: 8 }
                     }
                     transition={{
                        duration: reduceMotion ? 0 : 0.2,
                        ease,
                     }}
                     onSubmit={handleConfirmBan}
                     className="vh-panel w-full max-w-md space-y-4 p-6 shadow-2xl"
                  >
                     <h3 className="text-lg font-semibold">
                        Suspend {banTarget.email || banTarget.id}
                     </h3>
                     <div>
                        <label className="text-muted mb-1.5 block text-xs">
                           Duration
                        </label>
                        <div className="flex flex-wrap gap-2">
                           {BAN_DURATIONS.map((d) => (
                              <button
                                 key={d.id}
                                 type="button"
                                 onClick={() => setBanDuration(d.id)}
                                 className={
                                    banDuration === d.id
                                       ? "vh-chip-active text-xs"
                                       : "vh-chip text-xs"
                                 }
                              >
                                 {d.label}
                              </button>
                           ))}
                        </div>
                     </div>
                     <div>
                        <label className="text-muted mb-1.5 block text-xs">
                           Reason
                        </label>
                        <input
                           value={banReason}
                           onChange={(e) => setBanReason(e.target.value)}
                           placeholder="e.g. Unusual activity"
                           className="vh-input w-full text-sm"
                        />
                     </div>
                     <div className="flex justify-end gap-2 pt-2">
                        <button
                           type="button"
                           onClick={() => setBanTarget(null)}
                           className="vh-chip text-sm"
                        >
                           Cancel
                        </button>
                        <button
                           type="submit"
                           disabled={updatingUserUid === banTarget.id}
                           className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                        >
                           Confirm ban
                        </button>
                     </div>
                  </motion.form>
               </motion.div>
            )}
         </AnimatePresence>
      </div>
   );
};

export default AdminDashboard;
