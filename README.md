# MonMenu: Digital Menu and Ordering SaaS for Food Businesses

A multi-tenant **B2B SaaS** that gives restaurants, snack bars and small food businesses their own online storefront, order management and back-office, with online payments and subscription plans.

> **Public version of an older project.** This is a sanitized public copy (credentials and private data removed) of a SaaS I built in 2026. It is **not in production** and no longer maintained. The interface is in Brazilian Portuguese.

## What it does

**For the customer (public storefront at `/{store-slug}`)**
- Browse the menu, add to cart and check out.
- Track the order in real time and see order history.

**For the business owner (`/painel`)**
- Menu management (categories, products, options and variants).
- Orders, **kitchen display** (KDS), point of sale (PDV) and delivery drivers.
- Stock, customers, financial reports and scheduling.
- Store settings: opening hours, colors, online payment, automatic order acceptance.

**For the platform admin (`/admin`)**
- Store management, customers and platform finances.

**Integrations**
- **Mercado Pago** (OAuth, so each store receives its own payments).
- **Kirvano** checkout and webhooks for subscription plans (monthly, semester, yearly, lifetime).
- Transactional e-mail and WhatsApp messaging helpers.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, Zustand, Recharts, Framer Motion |
| Backend | Python, FastAPI, Pydantic, JWT auth, rate limiting (slowapi) |
| Database | Supabase (PostgreSQL), SQL migrations in `mon-menu-backend/migrations` |
| Deploy | Vercel (frontend), Render (backend) |

## Project structure

```
mon-menu-frontend/   Next.js app (storefront, store panel, admin)
mon-menu-backend/    FastAPI API (auth, menu, orders, checkout, payments, webhooks)
  migrations/        SQL migrations and seed data
```

## Running locally

**Backend**
```bash
cd mon-menu-backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # fill in your own values
uvicorn main:app --reload
```

**Frontend**
```bash
cd mon-menu-frontend
npm install
cp .env.local.example .env.local   # fill in your own values
npm run dev
```

You will need your own Supabase project (run the SQL files in `migrations/`), and optional Mercado Pago and Kirvano accounts for payments. **No credentials are included in this repository.**

## Author

Built by **Claudio Monstans**, self-taught web developer based in Itabuna, Bahia, Brazil.
