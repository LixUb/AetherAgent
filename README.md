# AetherAgent

Market intelligence for the Indonesia Stock Exchange. **Status: Phase 5 (refinement).**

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
You must be signed in. The agent only answers requests from this machine because it spends your model
credit. The app has not had a security review; do not deploy it publicly.

## Accounts, alerts and schedules

Register at `/login`. The first account takes over data created before accounts existed. Further
registrations are closed unless `ALLOW_REGISTRATION=true`. There is no password reset.

Alerts and schedules are checked every minute **while the app is running**. Notifications appear in
the app only (no email or push).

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
- Accounts, watchlists, manual portfolio with sector exposure and concentration warnings
- Alerts (price, daily change, RSI, MACD, news), scheduled AI analysis, notification history, report download
- AI research: planning, 15 tools, parallel calls, retries, cancel, approval before saving, saved conversations, reports and watchlists, audit log

## Animation and accessibility

GSAP (panel entrance and scroll reveals), Motion (page transitions and micro-interactions) and Lenis
(smooth scrolling) all respect the reduced-motion setting. Prices and charts are never tweened.
Pages passed an automated axe-core audit; no manual screen reader test has been done.

## Security notes

Done: hashed passwords and session tokens, per-user data checks, login throttling, security headers,
approval before the agent changes data, localhost-only agent.
Known limits: the CSP allows inline scripts; rate limits are in memory; no password reset or
two-factor login; not reviewed by a third party. Keep it on your own machine.

## Not built yet

shadcn/ui and React Bits components, sector index performance, market capitalization and transaction
value for the whole exchange, foreign flow, market sentiment, live real-data verification.

## Data caveats

Yahoo Finance access is unofficial: it can break or be rate limited without notice, data is
delayed, and it is not licensed for redistribution. Check the terms, or move to a licensed
provider, before publishing the app. Add one by implementing `MarketProvider`
(`src/lib/market/types.ts`).

News comes from ANTARA RSS feeds; check their terms of use (https://www.antaranews.com/ketentuan-penggunaan) before publishing.

## Telegram

1. In Telegram, open @BotFather, send `/newbot`, and put the token in `.env.local` as `TELEGRAM_BOT_TOKEN`.
2. Send any message to your new bot, run `npm run telegram:id`, and add the `TELEGRAM_CHAT_ID` line it prints.
3. Restart the app and send `/cek` to the bot.

While the app runs, it watches your watchlists and holdings (daily move of 3% or more, RSI 70/30, MACD cross,
holding loss of 8%, new headlines), sends alerts and scheduled reports, and asks for approval with buttons.
Commands: `/cek`, `/porto`, `/alert`, `/berita BBCA`, `/baru`, `/help`; any other text is a question for the AI.
It only listens to the configured chat. It cannot buy or sell anything.
Market data and your holdings reach Telegram, and the model provider when AI review is on.
