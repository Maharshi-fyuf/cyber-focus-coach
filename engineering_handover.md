# Cyber Focus Coach — Engineering Handover Document

**Date:** 2026-07-21
**Project:** Cyber Focus Coach
**Status:** MVP Development Phase (Post-Milestone 7)

---

## 1. Executive Summary

**What this project is:** Cyber Focus Coach is a local-first, AI-powered cybersecurity learning assistant and focus tracker. It combines a structured learning curriculum (Roadmap) with a Pomodoro-style distraction monitor (Focus Engine) to help users stay engaged while studying complex technical topics.

**Why it exists:** To bridge the gap between passive learning and active focus by providing real-time environmental monitoring (browser visibility, idle time, etc.) during study sessions, while maintaining a strict curriculum path.

**Current maturity:** Working MVP. Core session lifecycle, curriculum tracking, and browser-based focus monitoring are fully implemented. Quizzes and advanced analytics are pending. The system currently operates in a single-tenant (hardcoded user) mode designed for local execution.

**Long-term vision:** Evolve into a comprehensive web-based platform with multi-tenant authentication, webcam-based emotion/focus detection, spaced repetition quizzes, and AI-driven study recommendations.

**Primary architecture decisions:** 
- **NPM Workspaces Monorepo:** Keeps frontend, backend, and types tightly coupled.
- **SQLite Database:** Local, zero-config data persistence for the MVP.
- **Zustand (Frontend State):** Lightweight, un-opinionated state management avoiding Redux boilerplate.
- **Shared Types Boundary:** A dedicated `@cyber-focus-coach/shared` package enforcing strict contract parity between the DB schema, API, and UI.

---

## 2. Repository Structure

```
cyber-focus-coach/
├── client/           # React + Vite frontend application
├── server/           # Express + SQLite backend application
├── shared/           # TypeScript interfaces shared by client/server
├── archive/          # Deprecated code (e.g., vanilla JS prototype)
└── docs/             # Project documentation (glossary, postmortems)
```

- **`client/`**: Responsible for the UI, local state, and browser APIs. Depends on `react`, `react-router-dom`, `zustand`, `lucide-react`, and `@cyber-focus-coach/shared`.
- **`server/`**: Responsible for business logic, data persistence, and API exposure. Depends on `express`, `sqlite`, and `@cyber-focus-coach/shared`.
- **`shared/`**: Exists to guarantee the frontend and backend speak the exact same language. Changes to the database schema require changes here, which then break the TS compilation if the frontend doesn't adapt. 

---

## 3. System Architecture

The application is a standard three-tier architecture implemented as a TypeScript monorepo.

```mermaid
graph TD
    subgraph Client (Vite/React)
        UI[Pages & Components]
        Store[Zustand Stores]
        Engine[Focus Engine]
        Hooks[Custom Hooks]
        
        UI <--> Store
        UI <--> Hooks
        Engine --> Store
    end

    subgraph Shared Package
        Types[Interfaces & Enums]
    end

    subgraph Server (Express)
        Routes[Express Routers]
        Controllers[Business Logic]
        
        Routes --> Controllers
    end

    subgraph Database
        SQLite[(SQLite)]
    end

    Hooks -.->|REST API| Routes
    Engine -.->|REST API| Routes
    Controllers <--> SQLite
    
    Types -.-> Client
    Types -.-> Server
```

---

## 4. Data Flow

### Feature: Start Session & End Session
1. **User** clicks "Start Session" on the Dashboard.
2. **Dashboard UI** calls `startSession()` on `useSessionStore`.
3. **Zustand** fires `POST /api/session/start` to the Backend.
4. **Backend Controller** generates UUIDs, inserts a `running` row into `study_sessions`, logs a `session_start` to `focus_events`, and returns the session object.
5. **Zustand** updates its `currentSession` state and `status` to `running`.
6. **Session UI** mounts, mounting `useTimer` (which ticks every 1s updating `elapsedSeconds`) and the `FocusEngine`.
7. **User** clicks "End Session", opens the `SessionReviewModal`, enters notes, and clicks submit.
8. **Zustand** fires `POST /api/session/end` with the notes payload.
9. **Backend** calculates final `focused_minutes`, updates `study_sessions` to `completed`, inserts into `session_artifacts`, updates `daily_logs`, updates `streaks`, and returns success.
10. **Zustand** resets state to `IDLE`. UI navigates to Dashboard.

### Feature: Focus Engine Distraction
1. **User** tabs away (document visibility hidden).
2. **VisibilityDetector** fires a `TAB_HIDDEN` event via `FocusEngine.dispatch()`.
3. **FocusEventReporter** listener catches the event and fire-and-forgets a `POST /api/focus` to log it to the backend `focus_events` table.
4. **Session.tsx** listener catches the event, updates the UI "Focus Signals" panel to `AWAY`, increments the distraction counter, and starts a 10,000ms `graceTimer`.
5. If the user does not return within 10s, the timer fires and triggers `useSessionStore.pauseSession('Auto-paused: Tab hidden')`.

---

## 5. Database Schema

Implemented via `server/src/db/schema.sql` and `seed.sql`.

1. **`users`**: Defines the tenant. (MVP uses a hardcoded `default-user-id-001`).
2. **`settings`**: User preferences (idle thresholds, focus thresholds, camera toggles).
3. **`roadmap_topics`**: The curriculum hierarchy. 30 topics seeded. Self-referential `prerequisite_topic_id`.
4. **`study_sessions`**: The core transactional table. Tracks planned time, focused time, paused time, and status.
5. **`focus_events`**: Append-only log of every state change (start, pause, resume) and focus distraction (tab switch, blur, idle).
6. **`session_artifacts`**: Qualitative data captured at the end of a session (notes, blockers, wins).
7. **`daily_logs`**: Aggregated roll-up table summarizing a user's day. (Used for dashboard/history).
8. **`streaks`**: Gamification table tracking consecutive days active.
9. **`quizzes`**: Multiple-choice questions tied to topics. (Seeded, but backend/UI not yet implemented).
10. **`quiz_attempts`**: Ledger of user answers.

---

## 6. Backend (Express)

**Core Business Rules:**
- A user can only have **ONE** active session (`running` or `paused`) at a time. The API enforces this and throws a 400 if a second session is attempted.
- Session endpoints do NOT take an `:id` parameter. The backend inherently trusts the `DEFAULT_USER_ID` and infers the active session from the DB.
- Time calculations (`paused_minutes`, `focused_minutes`) use `Math.round(diff / 60000)` instead of `Math.floor`.

**Routes:**
- `/api/session/start` (POST): Creates session.
- `/api/session/pause` (POST): Transitions to paused, logs event.
- `/api/session/resume` (POST): Transitions to running, calculates elapsed pause time, logs event.
- `/api/session/end` (POST): Finalizes calculations, writes artifacts, updates streaks.
- `/api/session/active` (GET): Retrieves the running/paused session on mount.
- `/api/focus` (POST): Appends to `focus_events`.
- `/api/roadmap` (GET): Returns all topics.
- `/api/roadmap/:id/complete` (PATCH): Marks a topic complete.

---

## 7. Frontend (React/Vite)

**Pages:**
- `Dashboard.tsx`: Lands the user. Fetches `/api/dashboard/today` (currently mocked via `useDashboard.ts` hook).
- `Session.tsx`: The active timer view. Mounts detectors. Handles grace period auto-pause logic.
- `Roadmap.tsx`: Curriculum list view mapping over topics.

**State Management (Zustand):**
- `useSessionStore.ts`: The single source of truth for the active session. Maps strictly to backend `SessionStatus` strings (`running`, `paused`, `completed`, `IDLE`). Handles timer calculation via a `tick()` function based on `Date.now() - start_time` to avoid interval drift.

**Hooks:**
- `useTimer.ts`: Only mounts `setInterval`, calling `store.tick()` every second.
- `useRoadmap.ts`: Data fetching and completion mutations for the curriculum.

---

## 8. Focus Engine

**Design:** A singleton publisher/subscriber manager (`FocusEngine.ts`).

**Detectors:**
1. `VisibilityDetector`: Uses `document.visibilitychange`.
2. `WindowFocusDetector`: Uses `window.focus/blur`.
3. `IdleDetector`: Uses `mousemove/keydown/scroll`. Starts a 30s timer. Activity resets it.

**Reporter:**
- `FocusEventReporter`: Subscribes to the Engine. Fires `fetch()` to `/api/focus` to persist events. Designed as fire-and-forget so network latency doesn't block the UI thread.

**Lifecycle Integration:**
- Managed in `Session.tsx`. If a distraction event is fired, a 10s grace period timeout is started. If the user returns to focus, the timeout is cleared. If the timeout resolves, `pauseSession()` is invoked.

**Future Plans:**
- Add a `WebcamDetector` using `face-api.js` for pose estimation/emotion detection.

---

## 9. Roadmap System

**Current implementation:**
- The frontend fetches all topics. Topics are rendered in `RoadmapTrack.tsx`. If `is_locked` is false, the user can start a session tagged to that `topic_id`.
- The user can click a "Mark Complete" button, which fires `PATCH /api/roadmap/:id/complete`.

**Missing pieces:**
- **Quiz Gating:** Currently, topics are marked complete manually. The long-term plan is that completing a topic requires passing a quiz linked to that topic. The backend schema supports this, but the UI and controllers do not exist yet.

---

## 10. Session Lifecycle State Machine

```
[IDLE] 
  |
  +-- (POST /start) --> [running]
                           |
                           +-- (POST /pause) --> [paused]
                           |                        |
                           |<-- (POST /resume) -----+
                           |
                           +-- (POST /end) ----> [completed] --> (return to IDLE)
```
- `running` and `paused` are considered "Active" by the DB check.
- `completed` (and `abandoned`) are historical.
- Transitioning to `completed` handles artifact collection (notes/wins) and writes to the daily log and streak tables.

---

## 11. Shared Package

**Why it exists:** To prevent API drift between the frontend and backend.

**Exports:** Interfaces matching SQLite schema (`User`, `StudySession`, `RoadmapTopic`, `FocusEvent`). Types representing unions (`SessionStatus`, `FocusEventType`).

**How it works:** It's an NPM workspace. Running `npm run build -w shared` compiles the `.ts` to `.d.ts` and `.js` in `shared/dist`. The `client` and `server` `package.json` depend on `*`, linking locally. 

**Current Technical Debt:** The Vercel deployment fails because modern bundlers require the `"exports": { ".": "./dist/index.js" }` field in `shared/package.json`, which is currently missing.

---

## 12. Engineering Decisions

1. **Monorepo (NPM Workspaces):**
   - *Problem:* Syncing types across two repos is a pain.
   - *Chosen Solution:* Monorepo with a `shared` package.
   - *Trade-offs:* CI/CD pipelines require configuration to handle monorepo builds.
2. **SQLite over PostgreSQL:**
   - *Problem:* Friction for local MVP setup.
   - *Chosen Solution:* SQLite.
   - *Trade-offs:* Cannot easily scale to a SaaS multi-tenant web deployment without a migration, but perfectly fits the "local-first application" vision.
3. **Session Review Modal (vs. Route):**
   - *Problem:* Where to put the post-session review form.
   - *Chosen Solution:* A React Portal Modal mounted over the `Session.tsx` page.
   - *Trade-offs:* Keeps timer context visible, but prevents deep-linking directly to a "review phase" route.

---

## 13. Technical Debt

**Critical:**
- **Vercel Monorepo Build Failure:** `shared/package.json` needs the `"exports"` map. Vercel project settings must be set to root, not `/client`.

**Important:**
- **Manual Roadmap Completion:** Topic progression is currently honor-based (button click) rather than being gated by Quizzes.

**Minor:**
- **Focus Engine Grace Timer:** Uses a single generic `graceTimerRef`. Technically, if a user goes idle, switches tabs, and then returns to the tab (but stays idle), the cancellation logic might incorrectly clear the idle penalty. Needs dedicated timers per detector.
- **Math.round vs Math.floor:** Time drift exists between the frontend `tick()` and backend pause aggregations. Known and accepted for the MVP.

---

## 14. Known Bugs

| Severity | Bug | Cause | Workaround | Future Fix |
|---|---|---|---|---|
| HIGH | Deployment Failure (TS2307) | Vercel targets `client` and bypasses the `shared` build, or Vite fails to resolve `shared` because of missing `exports`. | Run locally via `npm run dev`. | Add `"exports"` to `shared/package.json` and fix Vercel Root Directory settings. |
| LOW | Loose Event Types in FocusEngine | Missing strict event validation on the backend `POST /api/focus`. | Trust the client. | Add Zod validation to the backend controller. |

---

## 15. Completed Milestones

- **M5 (Session Data Integrity):** Resolved a major architectural drift where the UI was passing `/:id/` params. Enforced the "Single Active Session per User" invariant on the backend.
- **M6 (Curriculum & Review):** Implemented the `Roadmap.tsx` UI and wired the `SessionReviewModal` to the `endSession` controller to capture notes/wins.
- **M7 (Focus Engine Integration):** Built the plugin architecture for the Focus Engine. Added visibility, window blur, and idle detection. Built the 10s grace period auto-pause integration. 

---

## 16. Remaining Roadmap (Proposed)

1. **Milestone 8: Production Fixes & Deployment**
   - *Why:* The app cannot be deployed to Vercel currently.
   - *Tasks:* Fix `shared/package.json`, configure Vercel, setup remote DB (or Turso for SQLite edge support).
   - *Complexity:* Low.

2. **Milestone 9: The Quiz Engine**
   - *Why:* Roadmap progression must be verified.
   - *Tasks:* Build `GET /api/quiz/:topic_id`, `POST /api/quiz/attempt`, and the Quiz UI. Tie `is_completed` to successful attempts.
   - *Complexity:* Medium.

3. **Milestone 10: Advanced Analytics & Focus Score**
   - *Why:* `focus_events` are collected but ignored. `focus_score_avg` is always null.
   - *Tasks:* Build a scoring model (e.g., base 100 - (distractions * penalty)). Display it on the dashboard.
   - *Complexity:* Medium.

4. **Milestone 11: Settings & Multi-tenancy**
   - *Why:* Grace period and idle thresholds are hardcoded in `Session.tsx`.
   - *Tasks:* Fetch from `/api/settings`. Implement basic auth (JWT/Auth0).
   - *Complexity:* High.

---

## 17. Repository Health Assessment

- **Architecture:** Excellent. Separation of concerns between UI, State, Engine, and API is clean.
- **Code Quality:** Very high. Strict TypeScript enforcement. Clean component boundaries.
- **Coupling & Cohesion:** Tight coupling is restricted solely to the `shared` package, which is exactly the point. Cohesion within feature modules is strong.
- **Type Safety:** Excellent. The recent M5 and M7 refactors eliminated generic string casting (`'ACTIVE'` vs `'running'`).
- **Testability:** Moderate. The code is highly modular (especially the Focus Engine), but **zero automated tests** currently exist. Jest/Vitest should be introduced soon.

---

## 18. Learning Notes (Educational Concepts Demonstrated)

This repository serves as a fantastic blueprint for learning intermediate/advanced engineering concepts:
- **Monorepo Workspaces:** How to share code locally without publishing to NPM.
- **Pub/Sub Pattern:** The `FocusEngine` acts as an event bus, demonstrating how to decouple UI components from browser APIs.
- **State Machines:** The Session lifecycle is a rigid finite state machine enforced by the backend database.
- **Dependency Inversion:** Detectors implement a `FocusDetector` interface, allowing the engine to run without knowing what specific sensors exist.
- **Optimistic/Pessimistic UI:** The session state relies on backend validation (pessimistic) to ensure the timer doesn't hallucinate state if the DB fails.

---

## 19. Questions for the Next Engineer

1. **Scoring Model:** We log `scoreDelta` values (-5, -10, -15) in the UI, but how should the backend aggregate these over a 60-minute session to produce a final `focus_score_avg` out of 100?
2. **Auth Strategy:** The backend queries rely on `const DEFAULT_USER_ID`. When we move to multi-tenant, do we use JWTs or cookie-based sessions?
3. **Database Migration:** When scaling beyond local MVP, will we stay on SQLite (via Turso/Litestream) or migrate to PostgreSQL? If PostgreSQL, we need a query builder/ORM (Drizzle/Prisma) to abstract the raw SQL strings currently in the controllers.

---

## 20. Final Summary

Cyber Focus Coach is in excellent shape. The foundation is rock solid, the types are strict, and the complex asynchronous state (timers + browser events + database states) is handled gracefully without race conditions.

Your immediate priority upon inheriting this repo should be addressing the Vercel deployment configuration (Milestone 8), followed by building out the Quiz infrastructure to make the Roadmap progression meaningful.

Good luck!
