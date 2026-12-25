# AetherAgent

Market intelligence for the Indonesia Stock Exchange. **Status: Phase 2 (market intelligence).**

## Run

    npm install
    cp .env.example .env.local
    npm run dev          # http://localhost:3000

Needs Node 22+. The dashboard runs without a database.

## Check the real data sources

    npm run check:live

Prints OK or FAIL for every Yahoo and ANTARA call. Run it once before trusting the pages.

## Windows: "Failed to load SWC binary"

Delete `node_modules`, run `npm cache clean --force`, then `npm install`. If it still fails, install the
Microsoft Visual C++ Redistributable (x64), or use `npm run dev:webpack` (slower, no native compiler needed).

## Database

    export DATABASE_URL=postgres://user:password@localhost:5432/aetheragent
    npm run db:migrate

## Checks

    npm test && npm run typecheck && npm run lint && npm run build

## What works

- Market overview: IHSG, breadth and movers for the tracked list
- Stock explorer: fundamental, technical and market cap filters, sorting, comparison of 2 to 4 stocks
- Stock pages: candlesticks, volume, MA20/50/200, Bollinger, RSI, MACD, support and resistance, fundamentals, annual statements, related headlines
- News: ANTARA feeds, filtered by keyword, ticker, category and date
- Database schema and first migration (not used by the app yet)

## Not built yet

AI agent, AI stock insights, news summaries, sentiment and price comparison (Phase 3); accounts,
watchlists, portfolio, alerts (Phase 4); GSAP, Motion, Lenis (Phase 5).

## Data caveats

Yahoo Finance access is unofficial: it can break or be rate limited without notice, data is
delayed, and it is not licensed for redistribution. Check the terms, or move to a licensed
provider, before publishing the app. Add one by implementing `MarketProvider`
(`src/lib/market/types.ts`).

News comes from ANTARA RSS feeds; check their terms of use (https://www.antaranews.com/ketentuan-penggunaan) before publishing.
