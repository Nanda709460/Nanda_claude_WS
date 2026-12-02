# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Java 17 and Node 18+ are needed. Maven is not: use the wrapper.

```bash
docker compose up -d db              # PostgreSQL 16 on localhost:5432 (optional, see profiles)
./mvnw spring-boot:run               # app on http://localhost:8080, postgres profile by default
SPRING_PROFILES_ACTIVE=demo ./mvnw spring-boot:run   # in-memory H2, no Docker

./mvnw test                          # all Java tests (JUnit 5, MockMvc, H2)
./mvnw test -Dtest=DashboardControllerTest           # one Java test class
npm install                          # once, for Jest
npm test                             # all frontend tests (Jest + jsdom)
npx jest render.test.js              # one frontend test file (run from repo root)
```

Run both suites before reporting done. The README and PRE-WORK give expected counts (Java 25, Jest 45 at the time of writing), but check the live output rather than trusting those numbers.

## Architecture

**Backend (Spring Boot 3.2, Java 17, `src/main/java/com/marlowefinch/ops/`).** Read-only JSON API under `/api`, no JPA. Each `*Controller` delegates to a repository, and each repository is plain SQL through `NamedParameterJdbcTemplate`. `DashboardRepository` holds the KPI, on-time, late-delivery and ticket queries. `VendorRepository` holds the vendor queries. Response types are Java records (`Kpis`, `CarrierOnTime`, `LateDelivery`, `TicketCategoryCount`, `Vendor`).

**Database and profiles.** Flyway runs `src/main/resources/db/migration/V1__schema.sql` and `V2__seed.sql` on startup, for both profiles. The default `postgres` profile uses the compose database. The `demo` profile runs the same migrations on H2 in PostgreSQL mode, and the tests always use H2. Profile-specific settings live in `application-postgres.properties` and `application-demo.properties`.

**Pinned clock.** "Today" is `2026-09-21`, set by `ops.today` in `application.properties` and exposed as a `Clock` bean in `ClockConfig`. Default date ranges, "days until" figures and test expectations all depend on it. Do not replace it with the system clock.

**Date semantics.** These rules are shared by the queries, the seed data and the answer key, so keep them consistent when changing SQL:
- Delivery figures are counted by `delivered_date`. In-transit deliveries are never counted.
- A delivery is on time when `delivered_date <= promised_date`.
- Orders are counted by `ordered_at`, and revenue excludes `status = 'cancelled'`.
- Tickets are counted by `opened_at`.

**Frontend (`src/main/resources/static/`).** `index.html`, `app.js` and `style.css` in vanilla JS, with no build step and no framework. `app.js` calls the `/api` endpoints with `fetch` for the selected date range, then draws four KPI tiles, two inline SVG charts, the late-delivery table and the vendor list. The app is exported through `initApp(document, fetchImpl)`, which the tests use.

**Frontend tests (`src/test/javascript/`).** `setup/loadApp.js` is the test harness. It loads `index.html` into jsdom, replaces `fetch` with an in-memory fake of every endpoint (fixtures match the seed data), and starts the app. `REGISTERED_IDS` in that file lists every element id. `harness.test.js` fails if `index.html` has an id missing from that list, so **any new element id must be added to `REGISTERED_IDS`**.

**Data.** `tools/make_seed.py` generates `V2__seed.sql` and `docs/data/deliveries-last-30-days.csv`. It also writes `docs/data/ANSWER-KEY.md`, which is git-ignored. Edit the generator, not the generated SQL or CSV, if the seed data needs to change.

**Known gaps.** `DateRange` does not validate `from`, `to` or `limit`. A malformed date returns 500, and `from` after `to` returns an empty result. This is tracked in `docs/tickets/TODO-232.md`.

## Constraints

- pom.xml dependencies are frozen. Any change needs a CHG ticket. (See `docs/PRE-WORK.md`. `docs/examples/hooks/pom-guard.sh` is a hook that enforces this.)
- The frontend has no new npm or Maven dependencies unless a ticket approves them.
- The API is read-only (GET only).
- `.mcp.json` registers a read-only `postgres` MCP server against the local compose database. It is for querying data, not for changing it.
