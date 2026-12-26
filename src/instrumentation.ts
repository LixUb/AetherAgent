/**
 * Calls /api/cron every minute while the server runs. There is no separate worker:
 * alerts and schedules are not checked while the app is stopped.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const g = globalThis as unknown as { monitor?: NodeJS.Timeout };
  if (g.monitor) return;
  process.env.CRON_SECRET ||= crypto.randomUUID();
  const every = Math.max(5, Number(process.env.MONITOR_SECONDS) || 60) * 1000;
  g.monitor = setInterval(() => {
    fetch(`http://localhost:${process.env.PORT || 3000}/api/cron`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
    }).then(
      (res) => res.ok || console.error(`[monitor] HTTP ${res.status}`),
      (e) => console.error("[monitor]", e.message),
    );
  }, every);
}
