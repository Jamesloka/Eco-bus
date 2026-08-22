---
name: testing-eco-bus
description: How to run and end-to-end test the ECO Bus Next.js app locally (booking, payment stub, ticket scanning, live GPS tracking, admin dashboard, role-based access).
---

# Testing the ECO Bus app locally

## Bring the app up

```bash
cd <repo>
# .env must exist with DATABASE_URL="file:./dev.db" and AUTH_SECRET (32+ chars)
npx prisma migrate dev   # only if prisma/dev.db is missing
npm run seed             # only if the DB is empty
npm run dev              # http://localhost:3000
```

**If pages render completely unstyled (plain HTML) and the dev log shows
`GET /_next/static/css/app/layout.css 404` in a tight loop**, the `.next`
build cache is stale. Fix:

```bash
pkill -f "next dev"; rm -rf .next; npm run dev
```

This is not an app bug — expect to hit it whenever the checkout was built by a
different Next.js/Tailwind run.

## Seed accounts

Password for all of them: `EcoBus#2024`

| Email | Role | Use for |
| --- | --- | --- |
| passenger@example.com | PASSENGER | booking flow, access-control negative tests |
| operator@ecobus.co.ke | OPERATOR | /admin, /admin/scan |
| admin@ecobus.co.ke | ADMIN | admin-only endpoints |
| driver@ecobus.co.ke | DRIVER | driver role checks |

Login is a plain form at `/login`; after signing in the header shows
`<name> · <role>`, which is the quickest way to confirm which session is active.

## Golden path: book → pay → e-tickets

1. `/search` → pick From/To (e.g. Nairobi → Nakuru) → **Search trips**.
2. Click **Select seats** on a trip → seat grid at `/trips/<id>`.
3. Click available (white) seats. Each selected seat needs a passenger name of
   **at least 2 characters** or **Hold seats & continue** stays disabled — this
   is a good built-in assertion for validation.
4. **Hold seats & continue** → redirects to `/bookings/<REF>` with status
   `HELD` and a 10-minute countdown.
5. Pick a payment method → **Pay & get e-tickets**. The provider is a demo stub
   (`/api/bookings/<ref>/pay` with a fake `providerToken`), so no real
   credentials or secrets are needed. Status flips to `CONFIRMED` and one QR
   card per seat renders.

## Getting a ticket serial for the scan test

The booking page only renders the serial *inside* the QR image — there is no
copyable text. Read it from the DB instead (read-only):

```bash
npx tsx -e "
import {PrismaClient} from '@prisma/client';
const p=new PrismaClient();
p.booking.findUnique({where:{reference:'ECO-XXXXXX'},include:{seats:{include:{ticket:true}}}})
 .then(b=>b.seats.forEach(s=>console.log(s.seatNumber,s.passengerName,s.ticket?.serial,s.ticket?.status)))
 .finally(()=>p.\$disconnect());"
```

Then, as **operator**, paste it at `/admin/scan`. Expected results:
`VALID` (green) → rescan the same serial gives `ALREADY USED` (amber) →
an unknown serial gives `INVALID · Ticket not recognised` (red).
The Validate button requires **≥ 8 characters** before it enables.
After a scan the booking page shows `Boarded <time>` for that seat.

## Live tracking

`npm run simulate` (separate shell) drives every BOARDING/IN_TRANSIT trip and
POSTs GPS pings; `/track` polls `/api/tracking/live` every 5 s.
Without the simulator the badge reads **Signal lost**; with it, **Live** plus
speed / km-to-go / ETA that change every poll.

Known gotchas when testing `/track`:

- **OpenStreetMap tiles may not load in the sandboxed browser** (blank grey
  basemap) even though `curl https://tile.openstreetmap.org/...` succeeds from
  the shell. Verify with
  `document.querySelectorAll('.leaflet-tile-loaded').length` — if it is 0 while
  `.leaflet-tile` is non-zero, it is a browser network restriction, not an app
  bug. The bus marker, route polyline and sidebar still render, so the feature
  is still testable.
- **The map fits bounds only once** (`FitToVehicles` in
  `src/components/live-map.tsx` guards with a `fitted` ref) and never follows
  the vehicle. With a single bus the initial fit zooms in very far, so the
  marker can leave the viewport within ~15 s and the map looks empty while the
  sidebar still says "Live". If you see an empty map, check the marker's
  `transform` via
  `document.querySelector('.leaflet-marker-icon').getBoundingClientRect()`
  before calling it a rendering failure — and reload the page to bring the
  marker back into view. A fix would be to re-fit/pan on each poll.

## Access control

As a passenger, `/admin` and `/admin/scan` both `redirect("/")` — assert that
the browser lands on the marketing home page and that the header nav has **no
"Operations" link**.

## Devin Secrets Needed

None. Everything runs against the local SQLite DB with a local `AUTH_SECRET`,
and payment is a demo stub.
