# Architecture Overview
## Cyber Focus Coach

**Version:** 1.0.0  
**Last Updated:** 2026-07-20

---

## System Overview

Cyber Focus Coach is a **monorepo** containing a React/TypeScript frontend and a Node.js/Express backend, running as two local processes that communicate over HTTP on localhost.

```
┌─────────────────────────────────────────────────────────────────┐
│                        USER'S MACHINE                           │
│                                                                 │
│  ┌─────────────────────────┐    ┌──────────────────────────┐   │
│  │   FRONTEND              │    │   BACKEND                │   │
│  │   React + Vite          │◄──►│   Node.js + Express      │   │
│  │   localhost:5173        │    │   localhost:3001         │   │
│  │                         │    │                          │   │
│  │  ┌──────────────────┐   │    │  ┌────────────────────┐  │   │
│  │  │  Focus Engine    │   │    │  │  Session Manager   │  │   │
│  │  │  (tab/cursor/cam)│   │    │  │  Streak Tracker    │  │   │
│  │  └──────────────────┘   │    │  │  Log Writer        │  │   │
│  │                         │    │  └────────────────────┘  │   │
│  │  ┌──────────────────┐   │    │                          │   │
│  │  │  Zustand Store   │   │    │  ┌────────────────────┐  │   │
│  │  │  (client state)  │   │    │  │  SQLite Database   │  │   │
│  │  └──────────────────┘   │    │  │  cfc.db            │  │   │
│  └─────────────────────────┘    │  └────────────────────┘  │   │
│                                 └──────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Module Map

```
cyber-focus-coach/               ← Monorepo root
│
├── client/                      ← React frontend (Vite)
│   ├── src/
│   │   ├── components/          ← Reusable UI components
│   │   ├── pages/               ← Route-level page components
│   │   ├── engine/              ← Focus Engine
│   │   │   └── detectors/       ← Visibility, Window Focus, Idle detectors
│   │   ├── stores/              ← Zustand global stores
│   │   └── hooks/               ← Custom React hooks
│   └── public/
│
├── server/                      ← Node.js + Express backend
│   ├── src/
│   │   ├── routes/              ← Express route handlers
│   │   ├── services/            ← Business logic
│   │   ├── db/                  ← SQLite connection + migrations
│   │   └── types/               ← Shared TypeScript types
│   └── data/                    ← SQLite database file (gitignored)
│
├── docs/                        ← All project documentation
│   ├── PRD.md
│   ├── TRD.md
│   ├── ARCHITECTURE.md          ← This file
│   └── ...
│
├── shared/                      ← Types shared between client + server
│   └── types.ts
│
├── .gitignore
├── package.json                 ← Root package.json (workspaces)
└── README.md
```

---

## Data Flow: Session Lifecycle

```
User clicks "Start Session"
        │
        ▼
[React] SessionPage.handleStart()
        │
        ├─► [API Client] POST /api/session/start
        │         │
        │         ▼
        │   [Express] sessionRoutes.start()
        │         │
        │         ▼
        │   [SessionService] createSession()
        │         │
        │         ▼
        │   [SQLite] INSERT INTO study_sessions
        │         │
        │         ◄─── returns session record
        │
        ├─► [FocusEngine] engine.start(config)
        │         │
        │         └─► begins sampling tab/cursor/camera every 1s
        │
        ▼
[Zustand] store.setSession({ status: 'running', ... })
        │
        ▼
[React] UI updates: timer starts, signals display live
```

---

## Data Flow: Focus Signal → Pause

```
FocusEngine samples every 1 second
        │
        ▼
computeConfidence(signals) → score: 0-100
        │
        ├── score >= threshold → grace period resets, continue
        │
        └── score < threshold → grace period increments
                  │
                  └── grace period > limit (10s)
                            │
                            ▼
                  [API Client] POST /api/session/pause { reason }
                            │
                            ▼
                  [SQLite] UPDATE study_sessions SET status='paused'
                  [SQLite] INSERT INTO focus_events
                            │
                            ▼
                  [Zustand] store.setStatus('paused')
                            │
                            ▼
                  [React] PauseModal renders with reason
```

---

## Component Status

| Module | Status | Notes |
|--------|--------|-------|
| Git Repository | ✅ Done | Initialized, main branch |
| Documentation | ✅ Done | Up to date |
| Project Scaffold | ✅ Done | npm workspaces monorepo |
| Frontend - React/Vite | ✅ Done | Fully operational |
| Backend - Express | ✅ Done | REST API operational |
| Database - SQLite | ✅ Done | Schema & seed data implemented via @libsql/client |
| Focus Engine | ✅ Done | Visibility, Window Focus & Idle detectors active |
| UI Components | ✅ Done | Reusable library built |
| Pages | ✅ Done | Dashboard, Session, Roadmap views active |
| Testing | ⏳ Not started | Zero automated tests exist |

---

## Key Architectural Decisions

See `docs/DECISIONS.md` for full decision rationale.

| Decision | Choice | Alternatives Considered |
|----------|--------|------------------------|
| Frontend framework | React + Vite | Next.js, Svelte |
| Type system | TypeScript | Plain JavaScript |
| Backend runtime | Node.js + Express | Python + FastAPI |
| Database | SQLite + @libsql/client | PostgreSQL, IndexedDB |
| State management | Zustand | Redux, React Context |
| Monorepo structure | npm workspaces | Turborepo, Nx |
