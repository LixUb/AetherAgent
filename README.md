# AetherAgent

Market intelligence for the Indonesia Stock Exchange. **Status: Phase 1 (foundation).**

## Run

    npm install
    cp .env.example .env.local
    npm run dev          # http://localhost:3000

Needs Node 22+. The dashboard runs without a database.

## Database

    export DATABASE_URL=postgres://user:password@localhost:5432/aetheragent
    npm run db:migrate

## Checks

    npm test && npm run typecheck && npm run lint && npm run build

## What works

- IHSG price and history with 1M to 5Y ranges
- Breadth, gainers, losers and most active, for the tracked list in `src/lib/market/universe.ts`
- Database schema and first migration (the app does not read or write it yet)

## Not built yet

Stock explorer, stock pages, news (Phase 2); AI agent via OpenRouter (Phase 3); accounts,
watchlists, portfolio, alerts (Phase 4); GSAP, Motion, Lenis (Phase 5). shadcn/ui and the
animation libraries are not installed yet.

## Data caveats

Yahoo Finance access is unofficial: it can break or be rate limited without notice, data is
delayed, and it is not licensed for redistribution. Check the terms, or move to a licensed
provider, before publishing the app. Add one by implementing `MarketProvider`
(`src/lib/market/types.ts`).
