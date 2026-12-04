"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useActionState } from "react";
import {
  restoreSignalAction,
  type SignalActionState,
} from "@/app/actions/signals";

const initialState: SignalActionState = { status: "idle" };

export function RestoreSignalButton({ id }: { id: string }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(
    restoreSignalAction,
    initialState,
  );

  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [state.status, router]);

  return (
    <form action={action} className="flex flex-col items-start gap-1">
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-brand/40 bg-surface px-3 py-1.5 text-xs font-semibold text-brand-dark transition hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Restaurando…" : "Restaurar"}
      </button>
      {state.status === "error" ? (
        <p role="alert" className="max-w-56 text-xs text-red-800">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
