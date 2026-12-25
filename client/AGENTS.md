# AGENTS.md — VestHub

Guidance for AI coding agents working in this repository.

## 1. Project Overview

**VestHub** is a mutual fund portfolio tracker and collaborative fund-sharing Progressive Web App (PWA) built with React 18, Vite 5, Tailwind CSS v4, and Firebase (Auth + Firestore).

The repository root contains `.vscode/` and `client/`. **All application source code, dependencies, configuration, and scripts live inside `client/`.**

---

## 2. Commands & Workflow

Run all commands from `client/` using `pnpm` (`pnpm-lock.yaml` is committed in `client/`):

```powershell
cd client
pnpm dev       # Start Vite dev server
pnpm lint      # Run ESLint across client/
pnpm build     # Vite production build + generate sitemap (client/public/sitemap.xml)
pnpm preview   # Preview production build locally
```

### Build & Tooling Notes

- `pnpm build` executes `vite build && node scripts/generate-sitemap.js`.
- `vite.config.js` uses **Terser** with `drop_console: true` and `drop_debugger: true` in production builds.
- `vite-plugin-pwa` (`registerType: "autoUpdate"`) generates the service worker and web manifest (`VestHub`).
- `vercel.json` rewrites all routes (`/(.*)`) to `/index.html` for SPA routing.

---

## 3. Tech Stack & Code Style

- **Framework:** React `^18.3.1`, Vite `^5.4.1`, React Router `^7.8.1`
- **Styling:** Tailwind CSS `^4.1.11` via `@tailwindcss/vite` (configured in `client/src/index.css` using `@theme` and `@layer components` — there is no `tailwind.config.js`)
- **Backend / Data:** Firebase `^12.1.0` (Auth + Firestore) + external NAV APIs
- **UI & Motion:** `framer-motion`, `lucide-react`, `react-icons`, `lightweight-charts` (TradingView NAV terminal), `sonner` (toasts), `react-helmet-async` (SEO)
- **Linting:** ESLint 9 flat config (`client/eslint.config.js`) for `**/*.{js,jsx}` with `react`, `react-hooks`, and `react-refresh` plugins.
- **Formatting (`client/.prettierrc`):**
  - `tabWidth: 3` (3 spaces, `useTabs: false`)
  - `semi: true`
  - `singleQuote: false` (double quotes)
  - `bracketSpacing: true`
  - `prettier-plugin-tailwindcss` enabled

---

## 4. Environment Variables (`client/.env`)

All client-side env vars use the `VITE_` prefix. Never log, expose, or commit `.env` values.

| Variable                                  | Purpose                                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `VITE_FIREBASE_API_KEY`                 | Firebase web API key                                                                                          |
| `VITE_FIREBASE_AUTH_DOMAIN`             | Firebase auth domain                                                                                          |
| `VITE_FIREBASE_PROJECT_ID`              | Firebase project ID                                                                                           |
| `VITE_FIREBASE_STORAGE_BUCKET`          | Firebase storage bucket                                                                                       |
| `VITE_FIREBASE_MESSAGING_SENDER_ID`     | Firebase messaging sender ID                                                                                  |
| `VITE_FIREBASE_APP_ID`                  | Firebase app ID                                                                                               |
| `VITE_NAV_DATA_API`                     | Endpoint for mutual fund schemes & latest NAVs (`data.js`, `periodReturns.js`)                            |
| `VITE_NAV_HISTORY_API`                  | Optional explicit historical NAV endpoint (`periodReturns.js`)                                              |
| `VITE_USER_EMAIL_FOR_DATA_MANIPULATION` | Email check gating admin/data-manipulation features (`Home.jsx`, `FundCollection.jsx`, `SmartView.jsx`) |
| `VITE_DOMAIN`                           | Base app URL used for password reset redirect (`ResetPassword.jsx` -> `/new-password`)                    |

---

## 5. Architecture & Directory Map

```text
client/
├── public/                 # Static assets, icons, theme logos (logo-light.png, logo-dark.png), robots.txt, manifest, generated sitemap.xml
├── scripts/
│   └── generate-sitemap.js # Generates public/sitemap.xml during `pnpm build`
└── src/
    ├── main.jsx            # Entry point (mounts AppProvider -> App)
    ├── App.jsx             # Runs useAntiInspect(), renders ResponsiveToaster + StartupGate + LockScreen/RouterProvider
    ├── index.css           # Tailwind v4 @theme tokens (dark/light), base styles, .vh-* component classes
    ├── provider/
    │   └── AppProvider.jsx # ThemeProvider -> AuthProvider -> AppLockProvider -> FundsProvider -> EditModeProvider
    ├── content/
    │   └── AppContent.jsx  # Route transition wrapper (AnimatePresence) + route-based bg class
    ├── routes/
    │   ├── router.config.jsx # All route definitions + <Seo> wrappers
    │   ├── ProtectedRoute.jsx# Redirects unauthenticated users to /login (and admins to /admin)
    │   ├── AdminRoute.jsx    # Exclusive guard for /admin (requires isAdmin)
    │   └── PublicRoute.jsx   # Redirects authenticated users to / (or /admin for admins)
    ├── context/
    │   ├── ThemeContext.jsx  # Theme state (`dark` / `light`) synced with `data-theme` & `localStorage`
    │   ├── useTheme.js       # `useTheme()` hook + theme storage constants
    │   ├── AuthContext.jsx   # `useAuthContext()` — user, loading, auth methods
    │   ├── AppLockContext.jsx# `AppLockProvider` wrapping `useAppLock(user)`
    │   ├── FundContext.jsx   # `useFundsContext()` — funds, sharedFunds, schemesData, categories, CRUD, lazy fetch triggers
    │   └── EditModeContext.jsx # `useEditMode()` — `isEditMode`, `toggleEditMode`, `setIsEditMode`
    ├── firebase/
    │   ├── firebase.config.js  # Initializes `app`, `db`, `auth`
    │   └── data.js             # All Firebase Auth, Firestore CRUD, fund-sharing ops, and NAV API fetches
    ├── lib/
    │   ├── aiInsights.js       # `getAiEndpoint`, `streamPortfolioHealthInsight`, `streamFundTrendInsight`, `streamPortfolioChat`, `generateChatTitle`, `formatRelativeTime` (Zero-PII + 24h cache for insights)
    │   ├── appLock.js          # Mobile OS detection, salted PBKDF2 PIN hashing, WebAuthn biometrics, grace/session helpers
    │   ├── getCalculations.js  # Portfolio & fund P&L / return calculations
    │   ├── updateFundsWithNAV.js # `updateUserFundsWithLatestNav`, `updateSharedFundsWithLatestNav`
    │   ├── periodReturns.js    # `attachPeriodNavHistory`, `fetchExtendedNavHistory`, `getPeriodPerformance`, `getPeriodReturn`
    │   ├── allocation.js       # `getAllocation` (portfolio breakdown)
    │   ├── searchFilter.js     # `searchFilter`
    │   ├── formatNumber.js     # `formatNumber`
    │   ├── formatSchemeName.js # `formatSchemeName`
    │   └── toTitleCase.js      # `toTitleCase`
    ├── hooks/
    │   ├── useAntiInspect.js         # Disables context menu / dev-tools shortcuts when `enabled` (`VITE_DEV !== "true"`)
    │   ├── useAppLock.js             # `useAppLockContext()` + mobile PIN/biometric lock lifecycle
    │   ├── useBodyScrollLock.js      # Reference-counted body/html scroll lock for modals & backdrops
    │   ├── useIOSPWA.js              # iOS standalone PWA detection/helpers
    │   ├── useOnlineStatus.js        # Online/offline state via browser events + `HEAD /__ping__` probe
    │   └── usePrefersReducedMotion.js# Respects OS `prefers-reduced-motion`
    ├── pages/              # Route-level page components
    └── components/         # Shared UI components, modals, layout, navigation
```

---

## 6. Routing Overview (`client/src/routes/router.config.jsx`)

- **Public routes (`PublicRoute` + `AppContent`):**
  - `/login` (`Login`)
  - `/register` (`Register`)
  - `/reset-password` (`ResetPassword`)
- **Universal route (no auth wrapper):**
  - `/new-password` (`NewPassword`)
- **Protected routes (`ProtectedRoute` -> `Layout` -> `AppContent`):**
  - `/` (`Home` — portfolio overview)
  - `/account` (`Account` — user profile & share permissions)
  - `/funds` (`Funds` — parent route with nested children):
    - `/funds/view-funds` (`ViewFunds`)
    - `/funds/edit-funds` (`EditFunds`)
    - `/funds/add-fund` (`AddFund`)
    - `/funds/shared-funds` (`SharedSenders`)
    - `/funds/shared-funds/details` (`SharedFunds`)
- **Admin route (`AdminRoute` + `AppContent`):**
  - `/admin` (`AdminDashboard` — maintenance mode, global banner, temp ban / disable login, MyNAV API health, audit log)
- **Fallback:** `*` -> `NotFound`

> **Note:** If you add, remove, or rename routes in `router.config.jsx`, also update the `routes` array in `client/scripts/generate-sitemap.js`.

---

## 7. Key Data Flows & Conventions

### Auth screens (`client/src/components/AuthLayout.jsx`)

- Sign in, sign up, reset password, and set new password share `AuthLayout` and `auth-layout.css`. Make layout and entrance changes there so all four routes stay consistent.
- Keep mobile cards sized to their content. The shared shell uses vertical auto margins to center cards that fit, and taller cards scroll from the top. The desktop brand panel shows an illustrative portfolio and uses the dark-surface logo. Form colors follow the active app theme.
- The shared Framer Motion entrance respects `prefers-reduced-motion`. Reuse `AuthField`, `AuthGoogle`, and `AuthSubmit` for auth controls. Keep submission and validation logic in the route pages.
- The reset email uses `VITE_DOMAIN` for the `/new-password` continuation URL. On `/new-password`, verify the Firebase `oobCode` before rendering the form. An invalid or expired code shows a link to request another reset email, and a missing code redirects to sign in.

### Context & Lazy Fetching (`FundContext.jsx`)

- `FundsProvider` automatically fetches user funds (`getFunds()` -> `updateUserFundsWithLatestNav` -> `attachPeriodNavHistory`) and checks `hasSharedSenders` (`getSendersWhoSharedWithMe()`) when `user` is authenticated; the `Shared funds` navigation tabs/links (`Navbar.jsx`, `Footer.jsx`, `FundCollection.jsx`, `Funds.jsx`) are only shown when `hasSharedSenders` is `true`.
- Secondary data sets are lazy-loaded via flags exposed by `useFundsContext()`:
  - `setIsFetchSharedFunds(true)` triggers `updateSharedFundsWithLatestNav`.
  - `setIsFetchCategories(true)` triggers `getCategory()`.
  - `setIsFetchSchemesData(true)` triggers `fetchAllDataFromApi()` (used in `AddFund`).
- Category names are normalized (`trim().toLowerCase()`) in `add()` / `edit()` to avoid duplicates.

### Firebase Operations (`client/src/firebase/data.js`)

Keep all direct Firestore and Firebase Auth calls inside `client/src/firebase/data.js` rather than scattering them across pages or components:

- **Auth:** `loginWithGoogle`, `registerUser`, `loginUser`, `logoutUser`, `resetPassword`, `verifyResetCode`, `updateResetPassword`, `getUserDetails`
- **Funds:** `getFunds`, `getCategory`, `addFund`, `editFund`, `deleteFund`
- **NAV APIs:** `fetchAllDataFromApi`, `fetchAllNAVs`
- **Sharing:** `updateUserSharePermission`, `getAllUsers`, `shareAllFunds`, `getSendersWhoSharedWithMe`, `getSharedFundsBySenderId`, `editSharedFund`, `getRecipientsSharedByMe`, `updateSharedFunds`, `unshareFunds`
- **Admin & App Config:** `checkIsAdmin`, `subscribeMaintenanceConfig`, `subscribeBannerConfig`, `subscribeUserStatus`, `updateMaintenanceConfig`, `updateBannerConfig`, `getAdminUsersAndStats`, `setUserAccountStatus`, `addAdminLog`, `getAdminLogs`, `subscribeAdminLogs`
- **AI Portfolio Chats:** `getAiChats`, `saveAiChat`, `deleteAiChat` (`users/{uid}/aiChats/{chatId}`, owner-only, max `30` chats / `60` msgs per doc)

### TradingView NAV Terminal & Period Returns (`NavTerminalModal.jsx`, `periodReturns.js`)

- `attachPeriodNavHistory` fetches 40 days (`1M`) via MyNAV `/api/history` (MFAPI default with automatic AMFI fallback for `<= 90` days; sorted `codes`, `35s` timeout + `1` retry) and attaches `periodNavHistory` in memory, showing a deduplicated `toast.warning` (`period-history-unavailable`) on partial/full failure without breaking the app; `Home.jsx` guards `1D` totals with `periodHistoryLoading` and `1D (partial: X/Y)`.
- `NavTerminalModal.jsx` renders `lightweight-charts` v5 (`CandlestickSeries` default + `AreaSeries` toggle), `1M`/`3M`/`1Y` (`3M`/`1Y` lazy-loaded via `fetchExtendedNavHistory` -> MyNAV `/api/history` MFAPI), TradingView-style `Measure` range box, `Magnet` toggle, `1D` hover return badge, and sticky header.
- All 10 modals/drawers (`NavTerminalModal`, `PortfolioAiModal`, `PortfolioChatDrawer`, `EditModal`, `DeleteModal`, `ShareModal`, `UnshareModal`, `AppLockModal`, `SmartView`, `AdminDashboard` Temp Ban) use `useBodyScrollLock()` + `overscroll-none` backdrops to prevent background scroll bleed and disable backdrop click-to-close so unsaved inputs stay safe (closing only via explicit `X`/`Cancel` buttons or `Esc`).

### Gemini AI Insights & Assistant (`aiInsights.js`, `PortfolioAiModal.jsx`, `PortfolioChatDrawer.jsx`, `NavTerminalModal.jsx`)

- **Backend Proxy (`MyNAV /api/ai`):** Uses `@google/genai` (`gemini-3.5-flash-lite` primary/`Basic` + `gemini-helium` fallback/`Premium`, `store: false`, `stream: true`) with SSE streaming (`portfolio_health`, `fund_trend`, and `portfolio_chat`), 24-hour `localStorage` (`vh_ai_cache_v3_*`) + Lambda SHA-256 (`v3:`) cache for insights (chat bypasses cache), 15 req/min IP rate limiting with stale-entry pruning, client-disconnect stream abort, and top-level CORS-safe `500` error guarding; `getAiEndpoint()` auto-derives `/api/ai` from `VITE_NAV_DATA_API` when `VITE_AI_API` is unset.
- **Strict Zero-PII, Sanitization & Bilingual UI:** Only anonymized fund stats and sampled NAV points are sent (`folioNumber`, `user` name, `email`, `uid`, `amfiCode`, and tokens are excluded); `sanitizeMarkdownInline` / `sanitizeChatText` strip stray `**`/`*`/`__`/backticks live while streaming (with trailing SSE buffer flush). `PortfolioAiModal.jsx` (with `"Ask Follow-up"` handoff into chat) and `NavTerminalModal.jsx` (`Explain` card) default to **`Hinglish`** (`Hinglish`/`EN` toggle) and share persisted `A-`/`A+` font zoom (`vh_ai_font_step`).
- **Multi-Turn AI Assistant (`PortfolioChatDrawer.jsx`, `Layout.jsx`):** Right-side slide-over drawer (desktop) / full-height bottom sheet (mobile) launched from the global bottom-right `Ask AI` FAB (`Layout.jsx` with `specialUser`-aware totals and `Outlet` context `openPortfolioChat`) or `PortfolioAiModal`'s `"Ask Follow-up"` button. Sends live anonymized portfolio context + last `10` turns (`Step[]`) while keeping the full active thread visible in UI, includes 4 localized Quick-Ask chips, `Stop`/`Retry` handling, desktop-only auto-focus, auto-growing hidden-scrollbar textarea, safe-area padding, and an in-drawer **History** panel (left of `Hinglish`/`EN` toggle) synced to Firestore (`users/{uid}/aiChats/{chatId}`, max `30` chats / `60` msgs per doc) with sticky `Back to chat` / `Refresh` sub-header, scrollable hidden-scrollbar list, smart local titles (`generateChatTitle`), relative age badges (`5m`/`1h`/`3d`), and 2-tap inline delete.

### Admin Console, Maintenance & Global Banner (`AdminDashboard.jsx`, `AuthContext.jsx`)

- `AuthContext` resolves `isAdmin` (`admins/{uid}`), `userStatus`, `maintenance`, and `banner` via Firestore `onSnapshot`; admins route exclusively to `/admin` (`AdminRoute`), while `App.jsx` gates blocked/maintenance users with `MaintenanceScreen` and `BlockedScreen` (both with live reverse countdown timers and delayed-status red badges).
- `AdminDashboard.jsx` includes 5×5 title-dedicated maintenance presets + `BrandCalendar` + past-time restrictions, `GlobalBanner.jsx` (theme-aware L-to-R shimmer + auto-expiry timer), MyNAV API health probes, user temp-ban/disable-login, and a live single-open date-grouped nested-scroll Audit Log (`subscribeAdminLogs`).

### Mobile App Lock & Privacy (`appLock.js`, `useAppLock.js`, `Home.jsx`)

- **Android & iOS Only (`isMobileOS()`):** App Lock is gated to Android and iOS/iPadOS devices and stores per-user salted PBKDF2-SHA256 PIN hashes in `localStorage` (`vh_app_lock_v1_<uid>`) with 5-attempt exponential lockout.
- **Session & Auto-Lock Timing:** Unlock state persists across same-session page refreshes via `sessionStorage` (`vh_app_unlocked_v1_<uid>`) and enforces a user-configurable auto-lock grace period (`Immediately` / `10s` / `30s`) when returning from background or reopening.
- **Biometrics (WebAuthn):** Optional platform biometric unlock (`registerBiometric` / `verifyBiometric`) stored per device (`vh_app_biometric_v1_<uid>`), with 4-digit PIN fallback and `"Forgot PIN? Sign out"` recovery on `LockScreen.jsx`.
- **Dashboard Privacy & Status:** `Home.jsx` includes an eye toggle (`vh_hide_dashboard_values`) that masks monetary values with Telegram-style animated particles (`SpoilerValue.jsx`); `Navbar.jsx` displays a live `Online`/`Offline` badge (`useOnlineStatus.js` with retry + 10s auto-recovery), `Tooltip.jsx` is strictly desktop-only (`(hover: hover) and (pointer: fine)` + `min-width: 768px` + `onTouchStart` suppression, replacing native `title=` popups across icon buttons), and `StartupGate.jsx` mounts children after the intro completes so page animations play visibly.

### Styling & Design System (`client/src/index.css`)

- **Theme tokens:** Supports Dark (`:root`) and Light (`:root[data-theme="light"]`) CSS variables (`--vh-bg`, `--vh-surface`, `--vh-raised`, `--vh-brand`, `--vh-positive`, `--vh-negative`, etc.), font `Poppins`, and theme-synced brand logos (`logo-dark.png`, `logo-light.png` via `VestHubLogo.jsx`).
- **Reusable classes:** Prefer existing `.vh-*` classes (`.vh-panel`, `.vh-panel-soft`, `.vh-heading`, `.vh-subtitle`, `.vh-button`, `.vh-input`, `.vh-chip`, `.vh-chip-active`, `.vh-label`, `.vh-profit`, `.vh-loss`, `.vh-fund-grid`, `.vh-fund-card`, `.vh-period-row`) before inventing duplicate styles.
- **Layout:** `Layout.jsx` uses `min-h-dvh`, collapsible desktop sidebar (`md:ml-[var(--vh-sidebar-width)]`), `pb-28` on mobile for bottom nav clearance, and `max-w-7xl` for main content. `StartupGate.jsx` and `LockScreen.jsx` use `fixed inset-0 h-dvh` overlays.

### Reusable UI Components (`client/src/components/`)

- **Layout & Nav:** `Layout.jsx`, `Navbar.jsx`, `Footer.jsx`, `VestHubLogo.jsx`, `Tooltip.jsx`, `BackButtonOrLink.jsx`, `Seo.jsx`, `ResponsiveToaster.jsx`
- **Startup & Security:** `StartupGate.jsx`, `StartupBackdrop.jsx`, `LockScreen.jsx`, `MaintenanceScreen.jsx`, `BlockedScreen.jsx`, `GlobalBanner.jsx`, `AppLockModal.jsx`
- **Data Display:** `FundCollection.jsx`, `FundCard.jsx`, `SmartView.jsx`, `SpoilerValue.jsx`, `ButtonCard.jsx`, `Divider.jsx`, `CircularLoader.jsx`, `Skeleton.jsx`
- **Forms & Controls:** `SearchSelect.jsx`, `SelectDropdown.jsx`, `Switch.jsx`
- **Modals & Drawers:** `EditModal.jsx`, `DeleteModal.jsx`, `ShareModal.jsx`, `UnshareModal.jsx`, `AppLockModal.jsx`, `NavTerminalModal.jsx`, `PortfolioAiModal.jsx`, `PortfolioChatDrawer.jsx`

---

## 8. Checklist Before Finishing Any Task

1. Match Prettier style (`3`-space indent, double quotes, semicolons, sorted Tailwind classes).
2. Keep Firebase/Firestore logic in `client/src/firebase/data.js` and pure math/formatting in `client/src/lib/`.
3. Run verification from `client/`:
   - `pnpm lint`
   - `pnpm build`
