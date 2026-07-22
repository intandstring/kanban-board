# Kanban

A single-user kanban board with three views over the same cards: **board**, **table**, and
**calendar**. Spring Boot + PostgreSQL behind a React + TypeScript frontend, shipped as a Docker
Compose stack.

All three views render from a single `GET /api/boards/{id}`, so switching between them never
refetches, and a filter set in one still applies in the next. The current view lives in the URL
(`?view=table`), so it is linkable and survives a reload.

- Drag cards between columns, reorder them, and reorder columns
- Drag a card onto a day in the calendar to schedule it; undated cards wait in a side rail
- Filter by text, label, priority, or due window
- `Cmd-K` / `Ctrl-K` to jump to a card, create one, or switch views

## Running it

### First time

```bash
cp .env.example .env      # then edit DB_PASSWORD
docker volume create kanban-pgdata
```

The volume is external on purpose: `docker compose down -v` cannot delete it. The only way to lose
data is `docker volume rm kanban-pgdata`.

### Full stack

```bash
docker compose up --build
```

The app serves both the API and the built frontend at http://localhost:8081.

### Development

Two terminals, with Postgres from compose:

```bash
docker compose up -d postgres
```

```bash
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

```bash
cd frontend && npm install && npm run dev
```

The Vite dev server runs on http://localhost:5175 and proxies `/api` to the backend on 8090.

## Tests

```bash
cd backend && ./mvnw test
```

Repository and controller tests run against a real Postgres via Testcontainers, so Docker must be
running.

## Layout

```
backend/    Spring Boot: com.kanban.core (shared) + com.kanban.modules.board
frontend/   React + Vite: api/ contracts, components/views/ the three views
```

See `CLAUDE.md` for the architectural rules — fractional ordering, database-backed enums, and the
single board-tree fetch that feeds every view.
