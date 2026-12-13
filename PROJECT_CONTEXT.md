# Kalusugan — Project Context

## 1. Overview & Tech Stack
- **Purpose:** Offline-first Filipino personal health & nutrition tracker PWA (WHO Asia-Pacific BMI, Mifflin-St Jeor targets, 56-item Filipino food DB, barcode/Open Food Facts lookup, Gemini BYOK AI coaching & meal photo logging, and optional Supabase cloud sync).
- **Current Milestone:** **V3** (V1 Core Nutrition + PWA, V2 BYOK Gemini AI, V3 Supabase Auth & Offline-First Cloud Sync).
- **Stack:** React 18 (`react` / `react-dom` ^18.3.1), TypeScript (~5.6.2, `strict: true`), Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), `vite-plugin-pwa` (Workbox), `lucide-react`, `@supabase/supabase-js`, lazy-loaded `recharts`, `html5-qrcode`, and `@google/genai`.
- **Hosting:** Static Vite PWA deployed on **Vercel** via GitHub (`main` branch).
- **Commands (Windows PowerShell):**
  - Dev server: `npm.cmd run dev` (`vite`)
  - Production build & typecheck: `npm.cmd run build` (`tsc -b && vite build`) — no test runner is configured in `package.json`.
  - Preview build: `npm.cmd run preview` (`vite preview`)
  - Note: Use `npm.cmd` (not bare `npm`) in PowerShell, and use `;` instead of `&&` on Windows PowerShell 5.1.

## 2. Directory & Architecture Map
```text
├── .env.example                 # Optional VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY template
├── vite.config.ts               # Tailwind v4, VitePWA manifest (#059669), Workbox caching
└── src/
    ├── main.tsx                 # Mounts StrictMode > AuthProvider > CloudSyncProvider > App
    ├── App.tsx                  # Auth/guest gate, Workspace keyed by user?.id ?? 'guest', tab router
    ├── vite-env.d.ts            # Vite client & VITE_SUPABASE_* env typings
    ├── core/                    # Feature-agnostic shared infrastructure
    │   ├── ai/                  # Lazy @google/genai JSON client (gemini.ts) + BYOK hook (useGeminiSettings.ts)
    │   ├── auth/                # supabaseClient.ts, AuthContext.tsx, AuthPage.tsx, cloudSync.ts, useCloudSync.ts, SyncStatusBadge.tsx
    │   ├── layout/              # Responsive AppShell.tsx (desktop sidebar, mobile top/bottom bars) & Placeholder.tsx
    │   ├── profile/             # WHO Asia-Pacific calcTargets (calculations.ts), useProfile.ts, ProfilePage.tsx, AiSettingsCard.tsx
    │   ├── storage/             # Typed localStorage wrapper (index.ts) & JSON/CSV export/import (backup.ts)
    │   └── types/               # Global TS interfaces & Gemini model constants (index.ts)
    └── features/
        └── food/                # Isolated nutrition slice (DB, Open Food Facts, Vision, Recharts, Insights, useFoodLog.ts)
```

## 3. Data Contracts & Storage
- **LocalStorage Keys (`PREFIX = 'kalusugan:'` in `src/core/storage/index.ts`):**
  - `kalusugan:profile` (`UserProfile`) — Cleared on `signOut()`.
  - `kalusugan:foodEntries` (`FoodEntry[]`) — Primary meal log store; cleared on `signOut()`.
  - `kalusugan:foodLogs` (legacy fallback key) — Read by `getStoredFoodEntries()` if `foodEntries` is empty; cleared on `signOut()`.
  - `kalusugan:aiInsightsCache` (`Record<string, unknown>`) — Cached AI insight reports; cleared on `signOut()`, `clearGeminiApiKey()`, and cloud hydration.
  - `kalusugan:guestMode` (`boolean`) — Tracks local-only guest choice; cleared on `signOut()` and `openSignIn()`.
  - `kalusugan:geminiApiKey` (`string`) — **Device-only** BYOK Google AI Studio key; **preserved** on `signOut()`, excluded from backups (`PRIVATE_STORAGE_KEYS`).
  - `kalusugan:geminiModel` (`GeminiModel`) — Device-only model preference (`'gemini-4-hydrogen'` default, `'gemini-3.8-flash'` fallback); **preserved** on `signOut()`.
- **Supabase Schema & RLS (`src/core/auth/cloudSync.ts`):**
  - `profiles` (PK `id` uuid -> `auth.users(id)`): `id` (uuid), `name` (text), `age` (integer), `sex` (text), `ethnicity` (text), `weight_kg` (numeric), `height_cm` (numeric), `activity` (text), `updated_at` (timestamptz).
  - `food_entries` (PK `(user_id, id)`): `user_id` (uuid -> `auth.users(id)`), `id` (text), `date` (text), `meal_type` (text), `name` (text), `serving_size` (text), `calories` (numeric), `protein` (numeric), `carbs` (numeric), `fat` (numeric), `sodium` (numeric), `source` (text), `health_tags` (jsonb), `updated_at` (timestamptz).
  - **RLS & Grants:** Row-Level Security enabled for `authenticated` users scoped to `auth.uid() = id` (`profiles`) and `auth.uid() = user_id` (`food_entries`).
- **Core TypeScript Types (`src/core/types/index.ts`):**
  - `UserProfile`, `HealthTargets`, `FoodEntry`, `MealType`, `FoodSource`, `TabId`, `GeminiModel` (`GEMINI_MODELS`, `DEFAULT_GEMINI_MODEL`, `FALLBACK_GEMINI_MODEL`).

## 4. Key Flows & State Management
- **Provider Hierarchy & Auth Gate:** `main.tsx` wraps `<App />` with `AuthProvider` -> `CloudSyncProvider`. `App.tsx` renders loading state while restoring Supabase session, `<AuthPage />` when `!loading && !user && !isGuestMode`, or `<TrackerWorkspace key={user?.id ?? 'guest'} />` (remounts cleanly on account switch/sign-out).
- **Initial Sign-In Sync & Guest Migration (`useCloudSync.ts`):**
  - When `user` becomes active online, fetches cloud `profiles` and `food_entries`.
  - Returning account (`cloudProfile !== null || cloudEntries.length > 0`): writes cloud data into `localStorage`, clears `aiInsightsCache`, and increments `hydrationVersion` so `useProfile`, `useFoodLog`, and `App` refresh React state immediately.
  - Empty cloud account + local guest data: uploads local `profile` and `foodEntries` to Supabase automatically.
- **Offline-First Writes & Background Sync:** `useProfile.save()` and `useFoodLog` mutations (`addEntry`, `removeEntry`, `scaleEntry`, `replaceEntries`, `loadSampleEntries`) write synchronously to `localStorage` and React state first, then call `syncProfile` / `syncUpsertEntries` / `syncDeleteEntry` / `syncReplaceEntries`. Offline mutations queue in refs and auto-flush on `window` `online` events; status renders via `SyncStatusBadge.tsx`.
- **BYOK AI Features (`src/core/ai/` + `src/features/food/`):**
  - Configured via `AiSettingsCard.tsx` (`useGeminiSettings`), storing key/model locally only.
  - `insightsEngine.ts` and `mealPhotoAnalyzer.ts` dynamically import `@google/genai` via `gemini.ts` (`generateGeminiJson`) or direct multimodal `GoogleGenAI` call (after client-side `<canvas>` JPEG compression to `<= 1024px`), auto-falling back from `gemini-4-hydrogen` to `gemini-3.8-flash` if a model is unavailable, and falling back to offline rule-based insights when no key or offline.

## 5. Non-Negotiable Invariants (Rules Never to Break)
- **Never upload `kalusugan:geminiApiKey`** (or `kalusugan:geminiModel`) to Supabase or include it in JSON/CSV backups (`backup.ts` & `cloudSync.ts` whitelist fields explicitly).
- **Write `localStorage` first** on all profile/meal reads and writes so offline usage and UI updates remain instant.
- **Graceful offline/unconfigured fallback:** Missing `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` makes `supabase` export `null` (`isSupabaseConfigured = false`) so Guest Mode works without crashing.
- **Clear user health data on `signOut()`:** Always invoke `clearUserSessionData()` (`profile`, `foodEntries`, `foodLogs`, `aiInsightsCache`, `guestMode`) to prevent cross-user leakage on shared browsers.
- **Feature isolation:** Keep `src/core/` domain-agnostic and isolate feature modules under `src/features/<module>/`.

## 6. Environment Variables & Deployment
- **`.env.local` (gitignored; template in `.env.example`):**
  - `VITE_SUPABASE_URL=` — Must be the base project URL (`https://<project-ref>.supabase.co`, `http(s)://` scheme, no trailing path).
  - `VITE_SUPABASE_ANON_KEY=` — Supabase project anonymous/public key.
- Both variables must also be set in **Vercel Project Settings -> Environment Variables** for cloud auth/sync in production; omitting them runs the deployed PWA in local Guest Mode.

## 7. Current Status & Planned Next Modules
- **Completed:**
  - **V1:** Core Filipino nutrition tracker (56-food DB, Manual, Open Food Facts + Barcode scanner), WHO Asia-Pacific targets, Dashboard, Calendar & Recharts Trends, Offline Insights, JSON/CSV backup, PWA.
  - **V2:** Local-only BYOK Gemini AI 7-day coaching (with cache + offline fallback) and Photo AI meal logger.
  - **V3:** Supabase email Auth + Guest Mode, persistent login, automatic guest-to-account migration, offline-first background sync, and `SyncStatusBadge` (`1c05f3d` on `main`).
- **Planned Feature Slices (under `src/features/`):** Exercise, Sleep, and Therapy modules.
