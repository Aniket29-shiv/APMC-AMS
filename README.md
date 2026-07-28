# AMS — Asset Management System

Asset Management System for the **Maharashtra State Agricultural Marketing Board (MSAMB)**
and its APMCs (Agricultural Produce Market Committees). Built per `../AMS_BUILD_SPEC.md`.

Bilingual (English / मराठी), multi-tenant (state → division → APMC), keyboard-first,
modelled on the trading software APMC staff already use daily.

## Stack

Next.js 14 (App Router, TS) · Tailwind + shadcn/ui · Prisma · MySQL 8 · NextAuth (credentials+JWT)
· next-intl · TanStack Table v8 · Recharts · ExcelJS · qrcode

## Run locally

```bash
# 1. MySQL
docker compose up -d          # (or docker-compose up -d) — MySQL 8 on localhost:3307

# 2. App
cp .env.example .env          # defaults already match docker-compose
npm install
npx prisma migrate dev        # apply migrations
npm run seed                  # ~4,000 assets, 12 APMCs, demo users (takes a minute)
npm run dev                   # http://localhost:3000
```

## Demo credentials

| Username | Password | Role | Scope |
|---|---|---|---|
| `admin` | `Admin@123` | Super Admin | State |
| `state.officer` | `Demo@123` | State Officer (MSAMB) | All APMCs |
| `secretary.pune` | `Demo@123` | APMC Secretary | Pune (Gultekdi) — Marathi default |
| `manager.pune` | `Demo@123` | Asset Manager | Pune (Gultekdi) |
| `manager.nashik` | `Demo@123` | Asset Manager | Nashik |
| `technician.pune` | `Demo@123` | Maintenance Technician | Pune |
| `auditor` | `Demo@123` | Auditor | State (read + audit) |
| `custodian.pune` | `Demo@123` | Employee (Custodian) | Self |

See `DEMO_GUIDE.md` for the demo click-path, `PROGRESS.md` for build status,
`DECISIONS.md` for deviations from the spec.

## Deployment (production target)

Azure App Service (Linux) + Azure Database for MySQL Flexible Server + Azure Blob Storage,
**Central India region — data resident in India**. Daily automated DB backup with 30-day
retention is configured at the Azure MySQL level. Deployment guide: `docs/deployment-azure.md`
(to be completed in Phase 7).

## Repository map

- `prisma/schema.prisma` — full domain model (§4); `prisma/seed/` — Maharashtra seed data (§10)
- `src/lib/auth/` — RBAC + tenant scoping; `src/lib/period.ts` — FY / Work Date / locks
- `src/app/[locale]/(shell)/` — all authenticated screens; `src/app/a/[shortId]` — public QR landing
- `src/app/api/v1/` — REST API (Zod-validated, permission-guarded, tenant-scoped)
- `src/messages/{en,mr}.json` — the two message catalogues; every user-facing string lives here
