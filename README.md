# ECO Bus — ticketing, reservation & live bus tracking

A full-stack web application for ECO Bus Company: passengers search departures, reserve a specific
seat, pay, and receive a scannable QR e-ticket; operations staff manage the fleet, validate tickets
at the gate, and watch every bus move on a live map.

Built with Next.js 15 (App Router) + TypeScript, Prisma (SQLite by default), Tailwind CSS and
Leaflet/OpenStreetMap.

## Features

**Passenger**
- Search departures by origin, destination and date, with live seat availability and fares.
- Interactive per-bus seat map (available / on hold / sold) with up to 6 seats per booking.
- Seats are held for 10 minutes; unpaid holds expire automatically and free the seat.
- Payment step (stubbed provider) issues one QR e-ticket per passenger seat.
- "My tickets" area and per-booking live tracking link.

**Operations / admin**
- Dashboard: active buses, running trips, tickets sold today, revenue today, upcoming departures.
- Boarding-gate ticket validation — each QR serial can be redeemed exactly once.
- Fleet, route and trip APIs, trip status transitions, tracking-device token issuing.

**Live tracking**
- On-bus devices POST GPS pings to `/api/tracking/ping` with a per-device bearer token.
- `/track` shows every reporting bus on a map with route line, speed, distance to destination,
  ETA and a "signal lost" state when pings go stale (>5 min).
- `npm run simulate` drives the seeded in-transit trips along their route for demos.

## Security

- Passwords hashed with bcrypt (cost 12); registration enforces length + character-class rules.
- Sessions are HS256 JWTs in an httpOnly, SameSite=Lax, Secure-in-production cookie (8h TTL).
- Role hierarchy `PASSENGER < DRIVER < OPERATOR < ADMIN` enforced server-side on every route.
- All request bodies validated with Zod; login responses are identical for unknown email and wrong
  password (no account enumeration).
- In-memory fixed-window rate limiting on login, registration, booking, payment, scanning and GPS
  ingest (swap for Redis when running more than one instance).
- Tracking-device tokens are stored as SHA-256 hashes and shown only once at issue time.
- Security headers + CSP applied in middleware; `/bookings` and `/admin` are gated by middleware.
- Double booking is prevented by a `@@unique([tripId, seatNumber])` constraint, not app logic.
- Sensitive actions are written to an `AuditLog` table.
- Payments are a stub: the API only ever receives a provider token, never card data.

## Getting started

```bash
npm install
cp .env.example .env      # set AUTH_SECRET to a random 32+ char string
npx prisma migrate dev
npm run seed
npm run dev               # http://localhost:3000
```

Seeded accounts (password `EcoBus#2024`):

| Role      | Email                    |
| --------- | ------------------------ |
| Admin     | admin@ecobus.co.ke       |
| Operator  | operator@ecobus.co.ke    |
| Driver    | driver@ecobus.co.ke      |
| Passenger | passenger@example.com    |

To watch buses move on `/track`, run the simulator in a second terminal:

```bash
npm run simulate            # optional: -- --base http://localhost:3000 --interval 5
```

## Scripts

| Script              | Purpose                                  |
| ------------------- | ---------------------------------------- |
| `npm run dev`       | Development server                       |
| `npm run build`     | Production build                         |
| `npm run lint`      | ESLint                                   |
| `npm run typecheck` | TypeScript, no emit                      |
| `npm test`          | Vitest unit tests                        |
| `npm run test:coverage` | Unit tests with a coverage report     |
| `npm run seed`      | Seed routes, buses, trips, users         |
| `npm run simulate`  | Emit GPS pings for in-transit trips      |
| `npm run db:reset`  | Drop, re-migrate and re-seed the database |

## Tests

Unit tests live in `tests/` and cover the domain logic in `src/lib` plus the request middleware.
They run in Node with Prisma, `next/headers` and time mocked, so no database or server is needed.
Requires Node >= 22.12.

```bash
npm test
npm run test:coverage
```

## API overview

| Method | Path                               | Access        |
| ------ | ---------------------------------- | ------------- |
| POST   | `/api/auth/register` `/login` `/logout` | public   |
| GET    | `/api/trips`, `/api/trips/:id/seats` | public      |
| POST   | `/api/bookings`                    | passenger     |
| POST   | `/api/bookings/:reference/pay`     | booking owner |
| DELETE | `/api/bookings/:reference`         | owner / operator |
| POST   | `/api/tickets/validate`            | operator+     |
| POST   | `/api/tracking/ping`               | device token  |
| GET    | `/api/tracking/live`               | public        |
| GET    | `/api/admin/*`                     | operator/admin |

## Deploying

The default datasource is SQLite for zero-setup local development. For production, point
`datasource db` in `prisma/schema.prisma` at `postgresql`, set `DATABASE_URL`, run
`npx prisma migrate deploy`, and replace the in-memory rate limiter with a shared store.
