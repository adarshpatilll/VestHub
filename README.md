# VestHub

**VestHub** is a mutual fund portfolio tracker and collaborative fund-sharing Progressive Web App (PWA) built with React, Vite, Tailwind CSS v4, and Firebase.

---

## Features

- **Portfolio Overview:** Track total invested amount, current value, profit & loss (P&L), overall returns, and portfolio allocation.
- **Fund Management:** Add mutual funds by searching available schemes, organize by category, and edit or remove holdings.
- **Live & Period NAV Tracking:** Automatically fetches latest NAVs and historical NAV data to compute period-wise performance.
- **Collaborative Fund Sharing:** Share your portfolio with other VestHub users, control sharing permissions from account settings, and view portfolios shared with you.
- **Authentication:** Email/password registration & login, Google Sign-In, and password reset flow powered by Firebase Auth.
- **PWA Support:** Installable on desktop and mobile with offline-ready caching and auto-updating service worker (`vite-plugin-pwa`).
- **Responsive Dark UI:** Built with Tailwind CSS v4, Framer Motion transitions, and Sonner toast notifications.

---

## Tech Stack

- **Frontend:** React 18, Vite 5, React Router v7
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`), Framer Motion, Lucide React, React Icons
- **Backend & Auth:** Firebase (Authentication & Cloud Firestore)
- **Notifications & SEO:** Sonner, React Helmet Async, Sitemap generator
- **Tooling:** pnpm, ESLint 9, Prettier (`prettier-plugin-tailwindcss`), Terser

---

## Project Structure

```text
VestHub/
├── AGENTS.md               # Guidance for AI coding agents
├── README.md               # Project documentation
└── client/                 # React + Vite application
    ├── public/             # Static assets, PWA icons, manifest, robots.txt, sitemap.xml
    ├── scripts/            # Build-time scripts (sitemap generation)
    └── src/
        ├── components/     # Reusable UI components, modals, layout, navbar
        ├── content/        # Route transition wrapper
        ├── context/        # AuthContext, FundContext, EditModeContext
        ├── firebase/       # Firebase initialization and Firestore/Auth operations
        ├── hooks/          # Custom hooks (PWA & UI helpers)
        ├── lib/            # Calculations, NAV updates, period returns, allocation, formatters
        ├── pages/          # Route-level pages
        ├── provider/       # AppProvider composing global contexts
        └── routes/         # Router config, ProtectedRoute, PublicRoute
```

---

## Getting Started

### Prerequisites

- **Node.js** (v18+ recommended)
- **pnpm** (`npm install -g pnpm`)
- A **Firebase** project with Authentication (Email/Password & Google) and Firestore enabled

### 1. Install Dependencies

All application commands run from the `client/` directory:

```powershell
cd client
pnpm install
```

### 2. Configure Environment Variables

Create a `.env` file inside `client/` and add the required `VITE_` variables with your own configuration values:

> **Security Note:** Never commit `client/.env` or expose real credentials in version control.

### 3. Run Locally

```powershell
pnpm dev
```

---

## Available Scripts

Run inside `client/`:

| Command          | Description                                                                              |
| ---------------- | ---------------------------------------------------------------------------------------- |
| `pnpm dev`     | Start the Vite development server                                                        |
| `pnpm lint`    | Run ESLint across `client/`                                                            |
| `pnpm build`   | Build production bundle into `client/dist/` and generate `client/public/sitemap.xml` |
| `pnpm preview` | Preview the production build locally                                                     |

---

## Deployment

`client/vercel.json` is configured with SPA rewrites (`/(.*) -> /index.html`) for seamless client-side routing on Vercel:

- **Root Directory:** `client`
- **Build Command:** `pnpm build`
- **Output Directory:** `dist`
