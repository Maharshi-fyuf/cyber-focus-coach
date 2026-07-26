# Changelog
## Cyber Focus Coach

All notable changes to this project are documented here.  
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).  
Versioning follows [Semantic Versioning](https://semver.org/).

---

## [Unreleased]

---

## [0.1.0] - Post Milestone 7

### Added
- Monorepo scaffold (client, server, shared workspaces)
- SQLite schema + seed data implemented via `@libsql/client`
- Session lifecycle API (`start`, `pause`, `resume`, `end`) with single-active-session enforcement
- Data endpoints for dashboard, roadmap, logs, and streaks
- Zustand session store (`useSessionStore`) synchronizing frontend state with backend
- Focus Engine with three detectors (Visibility, Window Focus, Idle) and 10s grace-period auto-pause
- Quiz backend endpoints (no frontend yet)
- Settings backend endpoints (no frontend yet)

---

## Version History

- **0.1.0**: Working MVP (Post Milestone 7)

