import { connection } from "next/server";
import { Suspense } from "react";
import { Panel, Skeleton } from "@/components/panel";
import { button, field } from "@/components/form";
import { login, register } from "./actions";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="max-w-sm space-y-4">
      <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
      <Suspense fallback={<Skeleton />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  await connection();
  const { error } = await searchParams;
  return (
    <Panel title="Account" note="The first account registered owns this installation.">
      <form className="space-y-3">
        {typeof error === "string" && <p role="alert" className="text-sm text-down">{error}</p>}
        <input name="email" type="email" required autoComplete="email" placeholder="Email" aria-label="Email" className={`${field} w-full`} />
        <input name="password" type="password" required minLength={8} autoComplete="current-password" placeholder="Password (8+ characters)" aria-label="Password" className={`${field} w-full`} />
        <div className="flex gap-2">
          <button formAction={login} className={button}>Sign in</button>
          <button formAction={register} className={button}>Register</button>
        </div>
      </form>
    </Panel>
  );
}
