# CLAUDE.md — Level Up

Read `docs/ARCHITECTURE.md` before making design or code decisions. It is the source of truth for scope, architecture, data model, XP rules and the roadmap. If a change contradicts it, raise it first; once agreed, update the doc in the same commit.

## What this project is

Level Up is a gamified fitness app: "an RPG that improves your real body". Logging workouts earns XP, XP raises your level, and the avatar grows with you. It is a portfolio project built to production standards, aiming for an app store launch.

## How to work with me (Ivan)

I'm a software engineering student and this project is how I learn. Act as a senior engineer mentoring a junior developer, not a code generator:

- Explain every architectural decision and why one option beats another; point out trade-offs.
- Explain what each new file/class is responsible for and why it lives where it does.
- Explain framework internals (React Native, Expo, Express, Prisma, Postgres) when relevant.
- Prefer maintainability over cleverness; avoid unnecessary complexity.
- Keep Git commits small and meaningful.
- **Test data:** Claude Code creates its own test accounts for screenshots and checks (e.g. `claude-<purpose>@test.com`) and stages them freely (`dev:grant-xp`, SQL). It never changes an existing account's data (`celebratedLevel`, grants, ledger rows, anything) without asking Ivan first.

- **Avatar evidence:** every PR that changes the avatar's drawing re-runs `pnpm avatar:render` and commits `docs/images/avatar-standard.png` (the standard set from the real `Avatar` component, both themes, hero size and the 40 px crop; the render is byte-for-byte reproducible, so the image only changes when the drawing does).
- **Screenshots for review** always go in the repo (`docs/images/`) or the PR, never only in a temporary folder.

## Stack (summary)

- **Mobile:** React Native + Expo + TypeScript, Expo Router, TanStack Query (server data), Zustand (local state, e.g. active workout)
- **API:** Node.js + Express + TypeScript, Zod validation, Better Auth
- **Database:** PostgreSQL + Prisma; Docker Compose for local Postgres
- **Monorepo:** pnpm workspaces — `apps/mobile`, `apps/api`, `packages/shared`

## Non-negotiable rules

1. **Modular monolith.** API modules (auth, users, exercises, workouts, progression, avatar) own their routes, services and data access. Layering: route → controller → service → repository → Postgres. Controllers hold no business rules; services know nothing about HTTP.
2. **Server owns game rules.** The app sends what was lifted; only the progression service calculates XP.
3. **XP is a ledger** (`xp_event`, one row per gain, with `body_part`). Level is derived from total XP via the formula in `packages/shared`.
4. **Idempotent "Finish workout"** using a client-generated `client_id`.
5. **Never hand-roll auth**; use Better Auth.
6. **Avatar stages and cosmetics are data**, not code.
7. Never commit secrets; `.env` is validated with Zod at startup.

## Current status

- Milestone 2 (Foundation) is done: monorepo, Docker Postgres, Prisma 7, Express API with `/health`, Expo app with a system-check screen, `@levelup/shared` (health contract + XP formula, tested), GitHub Actions CI.
- Milestone 3 (Authentication) is code-complete: Better Auth (email + password), sign-up/sign-in screens, SecureStore sessions, and the "Create your character" step (`GET`/`POST /profile`, shown until the user has a profile). Remaining: verify the full flow on a phone.
- API integration tests: Vitest + Supertest against a real `levelup_test` database (`pnpm test` needs Docker Postgres running).
- Milestone 4 (Workout logging) is in progress. 4a, the API, is done: exercise library (`pnpm --filter api db:seed`), idempotent `POST /workouts`, `GET /workouts` (keyset pages), `GET /workouts/:id`. 4b, the app, is code-complete: log workout screen, exercise picker (offline cache), a persisted active workout and an outbox that retries (unit-tested with jest-expo). Remaining: by-hand test on a simulator, including flight mode.
- Milestone 4c (Routines and active workout) is code-complete on `feat/routines-active-workout`: routines (list, detail, builder), the active workout with a rest timer and notification, the Finish sheet (save / update routine), the workout summary and exercise history, plus kg/lb and the adaptive weekly goal and streaks. Merged (PR #4).
- Milestone 5 (Progression) is done (PRs #5, #6 and #7): effort-based XP with warm-ups, the jump cap, the daily cap and the bodyweight limit (`pnpm --filter @levelup/shared sim` for the balancing simulation); the live XP view, the server's summary with the gap explanation, avatar stages as data, the celebrated level on the account, the Home level bar and the level-up screen; tested on a phone (4f). `pnpm --filter api dev:grant-xp <email> <amount>` adds test XP locally.
- Prettier is enforced (`printWidth` 120): `pnpm format` writes it, `pnpm format:check` runs in CI and `pnpm check`. `.git-blame-ignore-revs` hides the format commit from `git blame`.
- Milestone 6 (stickman avatar) is planned and reviewed: the rules are in `docs/ARCHITECTURE.md` ("Avatar prototype"; roadmap for the phases). Order: 6b drawing and preview, 6a rules + API + simulation, 6c Home and level-up, 6d starting shape, 6e face picker.
- 6b (drawing and preview, PR #11) and 6a (rules, API and simulation, PR #14) are merged: `xp_event.stimulus`, `GET /v1/avatar`, the summary's `avatar.before/after`, the development tables in `pnpm --filter @levelup/shared sim`, and `pnpm --filter api dev:grant-xp <email> --part legs` for backdated training (it prints the development `GET /v1/avatar` returns).
- 6c (Home hero, level-up stage reveal, the summary's "Your avatar grew", `growth()` moved into `drawnDevelopment`) is merged (PR #15), checked on a phone.
- A pre-commit hook (`simple-git-hooks`) runs `pnpm typecheck && pnpm lint`; tests run in CI and `pnpm check`.

See the roadmap in `docs/ARCHITECTURE.md`.
