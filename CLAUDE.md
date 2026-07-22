# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

A single-user kanban board: Spring Boot + PostgreSQL backend, React frontend, packaged as two Docker
containers (postgres + app). Spring Boot serves the built React bundle as static resources.

The defining feature is **multiple views over the same data** — board, table, and calendar all render
the same cards. `GET /api/boards/{id}` returns the whole board tree in one response and every view
reads it from the TanStack Query cache; switching views is a render change, never a refetch.

No auth, no multi-user, no realtime. Nothing in the schema blocks adding a `user_id` later.

## Stack (fixed decisions — do not substitute)

- **Backend:** Java 21, Spring Boot 4.x, Spring Data JPA, Spring Web MVC, Maven (wrapper: `./mvnw`).
  Note the Boot 4 modular naming: `spring-boot-starter-webmvc`, `spring-boot-starter-flyway`,
  per-module test starters (`spring-boot-starter-webmvc-test`).
- **Database:** PostgreSQL 16; **all** schema changes go through Flyway — never modify schema outside
  Flyway.
- **Frontend:** React 18 + TypeScript + Vite, TanStack Query, Tailwind CSS v4, shadcn/ui, dnd-kit,
  FullCalendar (React).
- **Infra:** Docker Compose (`postgres` + `app`); multi-stage Dockerfile builds the frontend and
  copies `dist/` into Spring's static resources. Postgres data is in the **external** volume
  `kanban-pgdata` (immune to `docker compose down -v`; created once via `docker volume create`).
- **API style:** REST, JSON, DTOs separate from entities.

## Ports

Shifted off the defaults so this stack runs alongside `personal-dashboard` (8080 / 5432):

| | this project | |
|---|---|---|
| Backend (`local` profile) | 8090 | |
| Vite dev server | 5175 | proxies `/api` to 8090 |
| Postgres (host mapping) | 5433 | container still listens on 5432 |
| App (docker compose) | 8081 | container still listens on 8080 |

## Commands

- **Backend (from `backend/`):** `./mvnw spring-boot:run -Dspring-boot.run.profiles=local`;
  `./mvnw test`; `./mvnw test -Dtest=ClassName` for one class
- **Frontend (from `frontend/`):** `npm run dev`, `npm run build`, `npm run lint`
- **Full stack:** `docker compose up --build`. DB credentials come from `.env` (never committed —
  see `.env.example`).

## Architecture principles

1. **Module isolation:** feature code lives in `com.kanban.modules.<name>` (controller, service,
   repository, entities, DTOs). Shared infrastructure lives in `com.kanban.core.*`. No cross-module
   imports except through `core`.
2. **Flyway namespacing:** migrations named `V<n>__<module>_<description>.sql` in
   `backend/src/main/resources/db/migration`. Never edit an applied migration — add a new versioned
   file.
3. **Ordering is fractional, never contiguous.** Ordered rows (`board_column`, `card`,
   `checklist_item`) carry a `DOUBLE PRECISION position`. A move stores the midpoint between its new
   neighbours, so one row is written per drag. `core/ordering/PositionService` owns that arithmetic
   and rebalances a sibling group when the gap between neighbours collapses. **Move endpoints take
   neighbour ids (`beforeId`/`afterId`), not a client-computed position** — ordering logic stays
   server-side.
4. **Enums live in the database, not in code.** Closed sets are lookup tables with `code` PK plus
   `label`, `sort_order`, `is_default` and any display columns (`card_priority.color`). The frontend
   fetches them (`/api/card-priorities`). Do not add Java enums or hardcoded TS unions for these —
   adding a value is an `INSERT` in a new migration. Codes the app branches on become named
   constants.
5. **Typed contracts:** TypeScript interfaces in `frontend/src/api/types/` mirror backend DTOs
   exactly. Every endpoint gets a matching type and a TanStack Query hook in `frontend/src/api/`.
6. **Optimistic mutations for anything drag-driven.** Move mutations rewrite the board tree in the
   query cache in `onMutate`, roll back in `onError`, invalidate in `onSettled`. A drag must never
   flicker or snap back on success.

## Conventions

- DTOs only at the API boundary; JPA entities are never serialized directly
- Spring profiles: `local` (Vite dev server + proxy) and `docker`
- Commit at the end of each phase with message `Phase N: <summary>`
