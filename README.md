# RallyPoint — Pickleball Community Platform

Find nearby players, organize matches, and build local pickleball communities.
The goal: reduce the friction between "I want to play" and "I'm in a game".

## Stack

| Layer | Choice |
|---|---|
| Frontend | React 18 + Vite, React Router, TanStack Query, Socket.io-client |
| Backend | Node.js + Express (modular monolith), Socket.io |
| Database | PostgreSQL via Prisma ORM |
| Auth | JWT access token (15 min) + refresh token (httpOnly cookie, 7 days) |

## Quickstart

**1. Start Postgres**

```bash
docker compose up -d
```

**2. Run the API**

```bash
cd server
cp .env.example .env
npm install
npm run db:push     # create tables
npm run db:seed     # demo data (optional but recommended)
npm run dev         # http://localhost:4000
```

**3. Run the client**

```bash
cd client
cp .env.example .env   # only needed if the API is not on :4000
npm install
npm run dev            # http://localhost:5173
```

## Demo accounts (password for all: `password123`)

- `admin@rallypoint.dev` — platform admin
- `anaya@example.com` — organizer, owner of "Jaipur Pickleball Club"
- `rohan@example.com`, `priya@example.com`, `kabir@example.com`, etc. — players around Jaipur

## Feature checklist (mapped to the design)

- [x] Registration with profile (skill level 1–5, city, geo location)
- [x] Login — JWT access + refresh-token rotation in httpOnly cookie
- [x] Player discovery — geo bounding-box search with radius + skill filter
- [x] Match creation — time, venue, player limit, optional community
- [x] Join / leave / cancel — with live updates over Socket.io
- [x] Double-join prevention — `UNIQUE(match_id, user_id)` + friendly 409
- [x] Double-booking prevention — application-level time-overlap check on join
- [x] Auto FULL → OPEN transitions when a match fills / a spot opens
- [x] Communities — create, join, member list, community-scoped matches
- [x] Activity feed — append-only log, cursor-paginated
- [x] RBAC — ADMIN role; cancel restricted to creator / community owner / admin
- [x] Rate limiting on auth endpoints, Zod validation, consistent `{ error: { code, message } }` shape

## Architecture

```
React client  ──REST (JWT)──▶  Express (modules: auth, players, matches, communities, activity)
     │                                                │
     └──Socket.io (match rooms + feed)◀───────────────┘
                                                │
                                          PostgreSQL
```

- **Stateless API** — no server-side sessions, so the API can scale horizontally behind a load balancer.
- **REST for CRUD, WebSocket for live state** — match list/detail refetch instantly when anyone joins/leaves/cancels.
- **Double-booking** is a business rule enforced in the service layer (time-overlap check), while duplicate joins are a data rule enforced by a DB unique constraint — two different layers, two different tools.

## API surface

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create account + profile |
| POST | `/api/auth/login` | Issue JWT (access + refresh cookie) |
| POST | `/api/auth/refresh` | Rotate refresh token, new access token |
| POST | `/api/auth/logout` | Revoke refresh token |
| GET | `/api/auth/me` | Current user + profile |
| GET | `/api/players/nearby?lat=&lng=&radiusKm=&skill=` | Discover players |
| GET | `/api/players/:id` | Player profile |
| GET | `/api/matches?status=&lat=&lng=&radiusKm=` | List/filter matches |
| GET | `/api/matches/mine` | My upcoming matches |
| POST | `/api/matches` | Create match |
| GET | `/api/matches/:id` | Match detail + roster |
| POST | `/api/matches/:id/join` | Join a match |
| POST | `/api/matches/:id/leave` | Leave a match |
| POST | `/api/matches/:id/cancel` | Cancel (creator/owner/admin) |
| GET | `/api/communities` | List communities |
| POST | `/api/communities` | Create community |
| GET | `/api/communities/:id` | Detail + members + matches |
| POST | `/api/communities/:id/join` | Join community |
| GET | `/api/activity/me?cursor=&limit=` | Activity feed (cursor paginated) |

## WebSocket events

- Client → server: `match:watch {matchId}`, `match:unwatch {matchId}`
- Server → client: `match:updated { matchId, reason }` — emitted on join / leave / cancel / create; the client invalidates its React Query caches.

## Production roadmap (not in this prototype)

Redis cache for hot discovery queries + Socket.io adapter · PostGIS for geo at scale ·
read replicas · queue (BullMQ) for notifications · CI/CD + tests + observability ·
feature flags and staged rollouts.
