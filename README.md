# IronForge Builders — Construction Company Management Platform

Project 09 of a 10-website full-stack portfolio. A complete construction company website
with services, a searchable project portfolio with before/after galleries and milestone
tracking, public quote requests, customer accounts with a project-tracking dashboard, and
a full admin dashboard — running entirely on **free** services (Cloudflare Pages +
Workers + D1 free tiers). No paid APIs, no credit card, no paid templates.

> Status: **live on free Cloudflare tiers (verified 2026-12-16).**
> - Website: https://ironforge-builders.pages.dev
> - API: https://ironforge-api.aq043518.workers.dev/api/health
> - Suggested repository name: `ironforge-builders-construction`

## Demo accounts (seed data, demo only)

| Role     | Email                  | Password    |
|----------|------------------------|-------------|
| Admin    | admin@ironforge.demo   | Admin@123   |
| Customer | demo@ironforge.demo    | Demo@123    |
| Customer | sara@ironforge.demo    | Customer@123 |

Admin: log in, then open `/admin`. Customer: log in, then open `/dashboard`.
Change these before any real deployment.

## Architecture

```
Browser (React SPA, Cloudflare Pages)
        │  fetch /api/*  (Bearer JWT)
        ▼
Cloudflare Worker (Hono, TypeScript REST API)
        │  parameterized SQL only
        ▼
Cloudflare D1 (SQLite) — users, services, projects, images, milestones,
                         team, testimonials, quote_requests, messages
```

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4 + Lucide icons, React Router.
  Industrial visual identity: charcoal + safety orange, hazard-stripe accents, blueprint
  grid, Oswald condensed display type + Inter.
- **Backend:** Cloudflare Workers + Hono. REST endpoints under `/api/*`.
- **Database:** Cloudflare D1 (SQLite) with versioned migrations and seed data.
- **Auth:** PBKDF2-SHA256 password hashing (100k iterations, per-user salt, WebCrypto),
  HMAC-SHA256 signed JWTs, role-based access control (`admin` / `customer`),
  server-side authorization on every protected endpoint, input validation on client and
  server, rate limiting on auth/quote/message endpoints, security headers.
  localStorage holds only the auth token — never data.
- **Images:** royalty-free Unsplash direct URLs with graceful fallback.

## Folder structure

```
project-09-construction-company/
├── frontend/                  # React + TypeScript + Vite + Tailwind
│   ├── src/
│   │   ├── components/        # Navbar/Footer, cards, before/after slider, UI kit
│   │   ├── context/           # Auth + toast provider
│   │   ├── lib/               # API client, types, money/date formatting
│   │   └── pages/             # Home, Services, Projects, Company (About/Team/Contact),
│   │                          # Quote, Auth, Dashboard, Admin
│   ├── index.html             # SEO + Open Graph meta
│   └── vite.config.ts         # /api proxy + vendor chunk splitting
├── worker/                    # Cloudflare Worker API (Hono)
│   ├── src/index.ts           # All REST endpoints, auth, RBAC
│   └── wrangler.toml          # Worker + D1 binding config
├── migrations/0001_init.sql   # Database schema (10 tables, FKs, checks, indexes)
├── db/seed.sql                # Demo users, 8 services, 10 projects, team, quotes…
├── scripts/api-tests.mjs      # 52 automated API tests
├── evidence/                  # Verification screenshots (desktop + mobile)
├── .env.example / worker/.dev.vars.example
└── package.json               # Convenience scripts
```

## Database tables

`users` (admin/customer) · `services` · `projects` (owner_id → customer account,
service_id FK, category/status checks, progress 0–100) · `project_images`
(gallery/before/after) · `project_milestones` · `team_members` · `testimonials` ·
`quote_requests` (new/reviewed/quoted/accepted/rejected + quoted_amount) ·
`contact_messages` · `activity_log`. Foreign keys, CHECK constraints and indexes
throughout.

Seed data: 3 users, 8 services, 10 projects (50 images incl. before/after pairs,
40 milestones), 6 team members, 5 testimonials, 6 quote requests, 3 messages.

## Run locally (no Cloudflare account needed)

Requires Node.js 18+.

```bash
cd worker && npm install
cd ../frontend && npm install
cd ..
npm run db:migrate:local
npm run db:seed:local
npm run dev:api    # terminal 1 — http://127.0.0.1:8787
npm run dev:web    # terminal 2 — http://127.0.0.1:5173
npm run test:api   # 52 automated API tests (API_URL env to override base)
```

## Features

**Public**
- Homepage: hero with live DB stats, 8 services, how-we-work process, featured
  projects, testimonials, quote CTA
- Company profile/about page with DB stats, team members page
- Services listing + detail pages (included features, price-from, related projects)
- Project portfolio: keyword search, category/status/city filters, 7 sort orders,
  pagination (all in the URL); project detail with photo gallery, **before/after
  comparison slider**, client/location/budget/timeline facts, milestone timeline,
  related projects
- Quote request form (service, project type, location, budget range, area, timeline)
  with client + server validation, stored in the database
- Contact form (stored messages)

**Customers** (register / login / logout)
- Dashboard: overview stats, my quote requests with live status + quoted amount,
  my projects with progress % and milestone tracking, messages with admin replies,
  send new inquiries
- Guest quote requests/messages are auto-linked when registering with the same email

**Admin** (`/admin`, responsive sidebar)
- Overview: DB stats, money totals, quotes-by-status, projects-by-category, activity log
- Projects CRUD incl. gallery + before/after image URLs, featured flag, linked
  customer account; milestone add/status/delete with automatic progress sync
- Services CRUD, testimonials CRUD, team CRUD
- Quotation workflow: new → reviewed → quoted (amount required) → accepted/rejected,
  admin notes visible to the customer
- Customers/users management: search, role change, activate/deactivate, delete
  (self-demotion/deactivation blocked)
- Messages inbox with reply (visible in customer dashboard)
- Searchable, paginated tables everywhere; toasts, skeletons, error/empty states

## API summary

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/health` · `/api/meta` (DB stats) | Public |
| POST | `/api/auth/register` · `/api/auth/login` · `/api/auth/logout` | Public / user |
| GET/PATCH | `/api/auth/me` | User |
| GET | `/api/services` · `/api/services/:slug` | Public |
| GET | `/api/projects` (search/filter/sort/pagination) · `/api/projects/:slug` | Public |
| GET | `/api/team` · `/api/testimonials` | Public |
| POST | `/api/quote-requests` · `/api/messages` | Public (rate-limited) |
| GET | `/api/me/dashboard` · `/api/me/quotes` · `/api/me/projects` · `/api/me/messages` | Customer |
| GET | `/api/admin/stats` | Admin |
| GET/POST/PUT/DELETE | `/api/admin/projects[/:id]` + `/api/admin/projects/:id/milestones`, `/api/admin/milestones/:id` | Admin |
| GET/POST/PUT/DELETE | `/api/admin/services[/:id]` · `/api/admin/testimonials[/:id]` · `/api/admin/team[/:id]` | Admin |
| GET/PATCH/DELETE | `/api/admin/quotes[/:id]` (status + quoted amount) | Admin |
| GET/PATCH/DELETE | `/api/admin/users[/:id]` · `/api/admin/messages[/:id]` | Admin |

## Deploy free on Cloudflare (Pages + Workers + D1)

1. Free account at https://dash.cloudflare.com, `npm i -g wrangler`, `wrangler login`.
2. `cd worker && npx wrangler d1 create ironforge-db` — paste the `database_id`
   into `worker/wrangler.toml`.
3. `npx wrangler d1 migrations apply ironforge-db --remote`
   `npx wrangler d1 execute ironforge-db --remote --file=../db/seed.sql`
4. `npx wrangler secret put JWT_SECRET` (strong random value).
5. `npx wrangler deploy` → `https://ironforge-api.<you>.workers.dev`.
6. `cd ../frontend && VITE_API_URL=https://ironforge-api.<you>.workers.dev npm run build`
7. `npx wrangler pages deploy dist --project-name ironforge-builders`
   (`frontend/public/_redirects` handles SPA deep links).
8. Change demo passwords immediately after first login.

Deployed resources for this demo: Pages project `ironforge-builders`, Worker
`ironforge-api`, D1 database `ironforge-db`
(`537e1ff1-f997-4b7e-9083-2ff9eddd82c0`), JWT_SECRET set as a Worker secret.

## Verification performed (2026-12-16)

- TypeScript typecheck (frontend + worker) and production build: pass.
- Local D1 migrations + seed via Wrangler: pass (3 users, 8 services, 10 projects,
  50 images, 40 milestones, 6 team, 5 testimonials, 6 quotes, 3 messages).
- **52 automated API tests, all passed** (`scripts/api-tests.mjs`): health, meta stats,
  services list/detail/404, team, testimonials, projects pagination (page 1 vs 2),
  category/status/featured filters, search, sorting, project detail
  (gallery + before/after + milestones + related), quote create + validation +
  inverted-budget rejection, message create, register/duplicate/weak-password,
  demo customer + admin login, wrong-password 401, protected 401, non-admin 403
  (stats/projects/create), customer dashboard data, admin quote status + amount
  update + search + invalid amount/status, admin project CRUD + milestone create/
  complete/progress-sync + delete → 404, service/testimonial create+delete,
  user search, admin stats, messages filter, unknown-route 404.
- Browser screenshots (desktop 1440px, mobile 390px) in `evidence/`: home, projects,
  project detail, services, quote, admin overview, customer dashboard — admin and
  customer login flows verified in-browser; no horizontal overflow after a mobile
  heading fix. Note: in the build sandbox, external Unsplash/Google Fonts requests
  were blocked by the network proxy, so screenshots show graceful placeholder
  backgrounds and fallback fonts; the URLs load normally in a regular browser.
- Live deployment verified: frontend `https://ironforge-builders.pages.dev` returns
  200 (incl. `/projects` and `/admin` deep links and JS assets), API health OK,
  live project data returned, demo admin and customer logins succeed on the live API.

## Known limitations (honest list)

- Photo upload is by URL (no file storage) to stay 100% free; Cloudflare R2 free
  tier could be added later.
- No email sending (no free transactional email wired); quote requests and messages
  are stored and managed in admin / customer dashboard.
- JWTs are stateless (7-day expiry); logout clears the client token but does not
  revoke server-side.
- Rate limiting is per-isolate in-memory — adequate for a demo, not a distributed limiter.
- Demo data (projects, clients, budgets) is sample portfolio data, not real clients.
