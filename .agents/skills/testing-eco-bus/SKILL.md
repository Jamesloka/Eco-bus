---
name: testing-eco-bus
description: How to run and end-to-end test the Eco-bus Next.js app locally (dev server, Prisma 7 + better-sqlite3, seeded logins, tracking simulator, ticket scanning) and known environment gotchas.
---

# Testing the Eco-bus app locally

## Bring the app up

```bash
source ~/.nvm/nvm.sh && nvm use 24      # package.json engines: ^20.19 || ^22.13 || >=24
cd /path/to/Eco-bus
npm install                            # postinstall runs `prisma generate` into src/generated/prisma
npx prisma migrate deploy && npm run seed
npm run dev > /tmp/dev.log 2>&1 &      # always tee to a file so server errors can be grepped later
npm run simulate > /tmp/sim.log 2>&1 & # required for buses to move on /track
```

`.env` at the repo root needs `DATABASE_URL="file:./prisma/dev.db"` and a 32+ char `AUTH_SECRET`.
Under Prisma 7 a relative `DATABASE_URL` resolves from the **repo root**, not the schema dir.

## Gotchas that have cost time

- **`Module did not self-register: .../better-sqlite3/build/Release/better_sqlite3.node`** /
  `ERR_DLOPEN_FAILED` with HTTP 500 on every DB-backed page: the native module was built against a
  different Node major than the one running the dev server. Fix:
  `nvm use 24 && npm rebuild better-sqlite3 && rm -rf .next` then restart `npm run dev`.
  Always start the dev server from the same Node version used for `npm install`.
- **Unstyled pages / `/_next/static/css/app/layout.css` 404** (Tailwind 4 + Turbopack): `rm -rf .next`, restart dev.
- **Simulator prints `0.0 km to go` / no movement**: the seeded in-transit trip has already "arrived".
  Re-seed with `npm run db:reset && npm run seed`, then restart `npm run simulate`; the bus should
  report ~25% progress with non-zero km remaining.
- **/track map is grey with no tiles** in sandboxes: `https://tile.openstreetmap.org` images fail to
  load in the browser (`naturalWidth === 0`) even when `curl` to the same URL returns 200. This is a
  network restriction, not a styling regression — assert on the bus marker, the green route polyline
  and the "Buses on the road" panel (`plate · km/h · km to go · ETA`) instead of on tiles.
  `FitToVehicles` fits once at high zoom, so the marker can sit outside the viewport; click the
  Leaflet `−` control a few times to bring it back into view.
- Live map polls `/api/tracking/live` every 5s. Prove movement by comparing the "km to go" value in
  the side panel ~30s apart, not by the marker pixel position.

## Seeded accounts (password `EcoBus#2024`)

`admin@ecobus.co.ke`, `operator@ecobus.co.ke`, `driver@ecobus.co.ke`, `passenger@example.com`.
Seeded routes are all Nairobi → {Nakuru, Mombasa, Kisumu}.

## Testing the booking + ticket flow through the UI

1. `/search` → pick From/To/date → "Search trips" → "Select seats".
2. Click seats, "Hold seats & continue" → `/bookings/<REF>` in `HELD` with a 10-min countdown.
3. Choose a payment method → "Pay & get e-tickets" → status `CONFIRMED`, one QR `<img>` per seat.
4. **Ticket scanning has no camera**: read the serial from SQLite and paste it at `/admin/scan`
   (operator or admin role):
   ```bash
   python3 -c "
   import sqlite3;c=sqlite3.connect('prisma/dev.db')
   print(list(c.execute(\"select t.serial,t.status,bs.seatNumber from Ticket t join BookingSeat bs on bs.id=t.bookingSeatId join Booking b on b.id=bs.bookingId where b.reference='ECO-XXXXXX'\")))"
   ```
   First validate → green `VALID`; validating the same serial again → amber `ALREADY USED`.
5. **Double-booking**: open the trip's seat picker in a second tab, book the seat in tab A, then submit
   the stale grid in tab B. Expect the red alert
   "One or more of those seats were just taken. Pick different seats." (API 409 / Prisma P2002).
6. Auth gate lives in `src/proxy.ts` (Next 16 rename of middleware): anonymous `/bookings` and `/admin`
   must 307 to `/login?next=<path>`.

## Quick non-UI smoke check

```bash
for p in / /search /login /register /track /bookings /admin /admin/scan; do
  echo "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:3000$p)  $p"; done
grep -niE "error|⨯|unhandled" /tmp/dev.log
```
Expect 200 for public pages and 307 for `/bookings`, `/admin`, `/admin/scan` when logged out.

## Devin Secrets Needed

None — all credentials are local seed data.
