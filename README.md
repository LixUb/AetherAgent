# AetherAgent

Market intelligence for the Indonesia Stock Exchange. **Status: Phase 3 (AI agent).**

## Run

    npm install
    cp .env.example .env.local
    npm run dev          # http://localhost:3000

Needs Node 22+.

## AI agent

Set in `.env.local`, then restart:

    OPENROUTER_API_KEY=your key
    OPENROUTER_MODEL=a model that supports tools

Models: https://openrouter.ai/models?supported_parameters=tools. Open http://localhost:3000/research.
The agent only answers requests from this machine because there is no login yet. Do not deploy it publicly.

## Database

Nothing to install: leave `DATABASE_URL` empty and data is stored in `./.data`. To use a PostgreSQL
server, set `DATABASE_URL`. Migrations run automatically on first use.

## Check the real data sources

    npm run check:live

Prints OK or FAIL for every Yahoo and ANTARA call. Run it once before trusting the pages.

## Windows: "Failed to load SWC binary"

Delete `node_modules`, run `npm cache clean --force`, then `npm install`. If it still fails, install the
Microsoft Visual C++ Redistributable (x64), or use `npm run dev:webpack` (slower, no native compiler needed).

## Checks

    npm test && npm run typecheck && npm run lint && npm run build

## What works

- Market overview: IHSG, breadth and movers for the tracked list
- Stock explorer: fundamental, technical and market cap filters, sorting, comparison of 2 to 4 stocks
- Stock pages: candlesticks, volume, MA20/50/200, Bollinger, RSI, MACD, support and resistance, fundamentals, annual statements, related headlines
- News: ANTARA feeds, filtered by keyword, ticker, category and date
- AI research: planning, 11 tools, parallel calls, retries, cancel, approval before saving, saved conversations, reports and watchlists, audit log

## Not built yet

Price alerts and scheduled monitoring (they need a background scheduler), accounts, watchlist editing,
portfolio (Phase 4); GSAP, Motion, Lenis (Phase 5).

## Data caveats

Yahoo Finance access is unofficial: it can break or be rate limited without notice, data is
delayed, and it is not licensed for redistribution. Check the terms, or move to a licensed
provider, before publishing the app. Add one by implementing `MarketProvider`
(`src/lib/market/types.ts`).

News comes from ANTARA RSS feeds; check their terms of use (https://www.antaranews.com/ketentuan-penggunaan) before publishing.
