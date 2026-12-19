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
- **UI & Motion:** `framer-motion`, `lucide-react`, `react-icons`, `sonner` (toasts), `react-helmet-async` (SEO)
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
├── public/                 # Static assets, icons, robots.txt, manifest, generated sitemap.xml
├── scripts/
│   └── generate-sitemap.js # Generates public/sitemap.xml during `pnpm build`
└── src/
    ├── main.jsx            # Entry point (mounts AppProvider -> App)
    ├── App.jsx             # Runs useAntiInspect(), renders ResponsiveToaster + RouterProvider
    ├── index.css           # Tailwind v4 @theme tokens, base styles, .vh-* component classes
    ├── provider/
    │   └── AppProvider.jsx # AuthProvider -> FundsProvider -> EditModeProvider
    ├── content/
    │   └── AppContent.jsx  # Route transition wrapper (AnimatePresence) + route-based bg class
    ├── routes/
    │   ├── router.config.jsx # All route definitions + <Seo> wrappers
    │   ├── ProtectedRoute.jsx# Redirects unauthenticated users to /login
    │   └── PublicRoute.jsx   # Redirects authenticated users to /
    ├── context/
    │   ├── AuthContext.jsx     # `useAuthContext()` — user, loading, auth methods
    │   ├── FundContext.jsx     # `useFundsContext()` — funds, sharedFunds, schemesData, categories, CRUD, lazy fetch triggers
    │   └── EditModeContext.jsx # `useEditMode()` — `isEditMode`, `toggleEditMode`, `setIsEditMode`
    ├── firebase/
    │   ├── firebase.config.js  # Initializes `app`, `db`, `auth`
    │   └── data.js             # All Firebase Auth, Firestore CRUD, fund-sharing ops, and NAV API fetches
    ├── lib/
    │   ├── getCalculations.js  # Portfolio & fund P&L / return calculations
    │   ├── updateFundsWithNAV.js # `updateUserFundsWithLatestNav`, `updateSharedFundsWithLatestNav`
    │   ├── periodReturns.js    # `attachPeriodNavHistory`, `getPeriodPerformance`, `getPeriodReturn`
    │   ├── allocation.js       # `getAllocation` (portfolio breakdown)
    │   ├── searchFilter.js     # `searchFilter`
    │   ├── formatNumber.js     # `formatNumber`
    │   ├── formatSchemeName.js # `formatSchemeName`
    │   └── toTitleCase.js      # `toTitleCase`
    ├── hooks/
    │   ├── useAntiInspect.js   # Disables context menu / dev-tools shortcuts
    │   └── useIOSPWA.js        # iOS standalone PWA detection/helpers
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
- **Fallback:** `*` -> `NotFound`

> **Note:** If you add, remove, or rename routes in `router.config.jsx`, also update the `routes` array in `client/scripts/generate-sitemap.js`.

---

## 7. Key Data Flows & Conventions

### Context & Lazy Fetching (`FundContext.jsx`)

- `FundsProvider` automatically fetches user funds (`getFunds()` -> `updateUserFundsWithLatestNav` -> `attachPeriodNavHistory`) when `user` is authenticated.
- Secondary data sets are lazy-loaded via flags exposed by `useFundsContext()`:
  - `setIsFetchSharedFunds(true)` triggers `updateSharedFundsWithLatestNav`.
  - `setIsFetchCategories(true)` triggers `getCategory()`.
  - `setIsFetchSchemesData(true)` triggers `fetchAllDataFromApi()` (used in `AddFund`).
- Category names are normalized (`trim().toLowerCase()`) in `add()` / `edit()` to avoid duplicates.

### Firebase Operations (`client/src/firebase/data.js`)

Keep all direct Firestore and Firebase Auth calls inside `client/src/firebase/data.js` rather than scattering them across pages or components:

- **Auth:** `loginWithGoogle`, `registerUser`, `loginUser`, `logoutUser`, `resetPassword`, `getUserDetails`
- **Funds:** `getFunds`, `getCategory`, `addFund`, `editFund`, `deleteFund`
- **NAV APIs:** `fetchAllDataFromApi`, `fetchAllNAVs`
- **Sharing:** `updateUserSharePermission`, `getAllUsers`, `shareAllFunds`, `getSendersWhoSharedWithMe`, `getSharedFundsBySenderId`, `editSharedFund`, `getRecipientsSharedByMe`, `updateSharedFunds`, `unshareFunds`

### Styling & Design System (`client/src/index.css`)

- **Theme tokens:** `bg-dark` (`#0b1016`), `bg-surface` (`#141d27`), `bg-surface-raised` (`#1b2733`), `brand` / `vh-amber` (`#f2bf62`), `light` (`#f4f6f8`), `muted` (`#9caab7`), `line` (`#293744`), `vh-red` (`#f28e96`), font `Poppins`.
- **Reusable classes:** Prefer existing `.vh-*` classes (`.vh-panel`, `.vh-panel-soft`, `.vh-heading`, `.vh-subtitle`, `.vh-button`, `.vh-input`, `.vh-chip`, `.vh-chip-active`, `.vh-label`, `.vh-profit`, `.vh-loss`, `.vh-fund-grid`, `.vh-fund-card`, `.vh-period-row`) before inventing duplicate styles.
- **Layout:** `Layout.jsx` applies `md:ml-60` for the desktop sidebar, `pb-28` on mobile for bottom nav clearance, and `max-w-7xl` for main content.

### Reusable UI Components (`client/src/components/`)

- **Layout & Nav:** `Layout.jsx`, `Navbar.jsx`, `Footer.jsx`, `BackButtonOrLink.jsx`, `Seo.jsx`, `ResponsiveToaster.jsx`
- **Data Display:** `FundCollection.jsx`, `FundCard.jsx`, `SmartView.jsx`, `ButtonCard.jsx`, `Divider.jsx`, `CircularLoader.jsx`, `Skeleton.jsx`
- **Forms & Controls:** `SearchSelect.jsx`, `SelectDropdown.jsx`, `Switch.jsx`
- **Modals:** `EditModal.jsx`, `DeleteModal.jsx`, `ShareModal.jsx`, `UnshareModal.jsx`

---

## 8. Checklist Before Finishing Any Task

1. Match Prettier style (`3`-space indent, double quotes, semicolons, sorted Tailwind classes).
2. Keep Firebase/Firestore logic in `client/src/firebase/data.js` and pure math/formatting in `client/src/lib/`.
3. Run verification from `client/`:
   - `pnpm lint`
   - `pnpm build`
