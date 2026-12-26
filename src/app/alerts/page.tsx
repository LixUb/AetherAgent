import { connection } from "next/server";
import { Suspense } from "react";
import { addAlert, addSchedule, readAll, removeAlert, removeSchedule, toggleAlert } from "@/app/actions";
import { button, field, linkButton } from "@/components/form";
import { Message, Panel, Skeleton } from "@/components/panel";
import { CONDITION_TYPES, conditionSchema, describe } from "@/lib/alerts";
import { requireUser } from "@/lib/auth/session";
import { fmtDateTime } from "@/lib/format";
import { getAlerts, getNotifications, getSchedules, MAX_SCHEDULES } from "@/lib/user-data";

export default function AlertsPage({ searchParams }: PageProps<"/alerts">) {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Alerts and monitoring</h1>
      <p className="text-xs text-muted">Checked every minute, only while this app is running. Market data is delayed.</p>
      <Suspense fallback={<Skeleton />}><Alerts searchParams={searchParams} /></Suspense>
    </>
  );
}

async function Alerts({ searchParams }: Pick<PageProps<"/alerts">, "searchParams">) {
  await connection();
  const user = await requireUser();
  const { error, symbol } = await searchParams;
  const [alerts, schedules, notifications] = await Promise.all([getAlerts(user.id), getSchedules(user.id), getNotifications(user.id)]);
  const hidden = (id: string) => <input type="hidden" name="id" value={id} />;

  return (
    <>
      {typeof error === "string" && <p role="alert" className="text-sm text-down">{error}</p>}
      <Panel title="Notifications" action={<form action={readAll}><button className={linkButton}>Mark all read</button></form>}>
        {notifications.length ? (
          <ul className="divide-y divide-line">
            {notifications.map((n) => (
              <li key={n.id} className={`py-2 text-sm ${n.read ? "text-muted" : ""}`}>
                {n.url ? <a href={n.url} rel="noopener noreferrer" className="hover:underline">{n.message}</a> : n.message}
                <span className="block text-xs text-muted">{fmtDateTime(n.createdAt)}{n.read ? "" : " · new"}</span>
              </li>
            ))}
          </ul>
        ) : <Message>No notifications yet.</Message>}
      </Panel>

      <Panel title="Alerts" note="Price and indicator alerts fire once. News alerts keep watching.">
        <form action={addAlert} className="mb-3 flex flex-wrap gap-2">
          <input name="symbol" required pattern="[A-Za-z]{4}" placeholder="Ticker" aria-label="Ticker" defaultValue={typeof symbol === "string" ? symbol : ""} className={`${field} w-28`} />
          <select name="type" aria-label="Condition" className={field}>{CONDITION_TYPES.map((c) => <option key={c} value={c}>{c.replaceAll("_", " ")}</option>)}</select>
          <input name="value" type="number" step="any" min={0} placeholder="Value (price, % or RSI)" aria-label="Value" className={`${field} w-52`} />
          <button className={button}>Add alert</button>
        </form>
        {alerts.length ? (
          <ul className="divide-y divide-line">
            {alerts.map((a) => {
              const c = conditionSchema.safeParse(a.condition);
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                  <span className="font-mono">{a.symbol}</span>
                  <span className="flex-1">{c.success ? describe(c.data) : "invalid condition"}</span>
                  <span className={`text-xs ${a.active ? "text-up" : "text-muted"}`}>{a.active ? "active" : "off"}</span>
                  <form action={toggleAlert}>{hidden(a.id)}<input type="hidden" name="active" value={String(!a.active)} /><button className={linkButton}>{a.active ? "Turn off" : "Re-arm"}</button></form>
                  <form action={removeAlert}>{hidden(a.id)}<button className={linkButton}>Delete</button></form>
                </li>
              );
            })}
          </ul>
        ) : <Message>No alerts yet.</Message>}
      </Panel>

      <Panel title="Scheduled AI analysis" note={`Times are WIB. Each run uses your OpenRouter credit. Up to ${MAX_SCHEDULES}.`}>
        <form action={addSchedule} className="mb-3 space-y-2">
          <textarea name="prompt" required minLength={5} maxLength={1000} rows={2} aria-label="What to analyze" placeholder="e.g. Summarize today's market and check my portfolio" className={`${field} w-full`} />
          <div className="flex flex-wrap items-center gap-3">
            <input name="time" type="time" required aria-label="Time (WIB)" className={field} />
            <label className="text-sm"><input type="checkbox" name="weekdaysOnly" defaultChecked className="mr-1" />Weekdays only</label>
            <button className={button}>Add schedule</button>
          </div>
        </form>
        {schedules.length ? (
          <ul className="divide-y divide-line">
            {schedules.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="font-mono">{s.time}</span><span className="flex-1">{s.prompt}</span>
                <span className="text-xs text-muted">{s.weekdaysOnly ? "weekdays" : "daily"}</span>
                <form action={removeSchedule}>{hidden(s.id)}<button className={linkButton}>Delete</button></form>
              </li>
            ))}
          </ul>
        ) : <Message>No schedules yet.</Message>}
      </Panel>
    </>
  );
}
