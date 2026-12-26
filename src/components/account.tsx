import Link from "next/link";
import { connection } from "next/server";
import { logout } from "@/app/login/actions";
import { attempt } from "@/lib/attempt";
import { currentUser } from "@/lib/auth/session";
import { unreadCount } from "@/lib/user-data";
import { linkButton } from "./form";

export async function Account() {
  await connection();
  const user = await attempt(currentUser);
  if (!user) return <Link href="/login" className="block px-4 py-3 text-sm text-muted hover:text-fg">Sign in</Link>;
  const unread = await unreadCount(user.id);
  return (
    <div className="space-y-1 px-4 py-3 text-xs">
      <p className="truncate text-muted">{user.email}</p>
      {unread > 0 && <Link href="/alerts" className="block text-warn">{unread} new notification(s)</Link>}
      <form action={logout}><button className={linkButton}>Sign out</button></form>
    </div>
  );
}
