"use client";

import { useActionState, useMemo } from "react";
import { loginAction, type LoginActionState } from "@/app/actions/auth";

type LoginFormProps = {
  initialNext: string;
  initialMessage?: string;
};

export function LoginForm({ initialNext, initialMessage }: LoginFormProps) {
  const initialState = useMemo<LoginActionState>(
    () => ({
      status: initialMessage ? "error" : "idle",
      message: initialMessage,
      next: initialNext,
    }),
    [initialMessage, initialNext],
  );

  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} className="mt-8 space-y-5">
      <input type="hidden" name="next" value={state.next} />

      {state.message ? (
        <p
          role="alert"
          aria-live="assertive"
          className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {state.message}
        </p>
      ) : null}

      <div>
        <label htmlFor="username" className="block text-sm font-semibold">
          Usuario
        </label>
        <input
          id="username"
          name="username"
          type="text"
          required
          maxLength={64}
          autoComplete="username"
          aria-invalid={Boolean(state.fieldErrors?.username)}
          aria-describedby={state.fieldErrors?.username ? "username-error" : undefined}
          className="mt-2 w-full rounded-lg border border-line bg-surface px-3 py-2 outline-none focus:border-brand"
        />
        {state.fieldErrors?.username ? (
          <p id="username-error" className="mt-1 text-sm text-red-700">
            {state.fieldErrors.username}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-semibold">
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          maxLength={128}
          autoComplete="current-password"
          aria-invalid={Boolean(state.fieldErrors?.password)}
          aria-describedby={state.fieldErrors?.password ? "password-error" : undefined}
          className="mt-2 w-full rounded-lg border border-line bg-surface px-3 py-2 outline-none focus:border-brand"
        />
        {state.fieldErrors?.password ? (
          <p id="password-error" className="mt-1 text-sm text-red-700">
            {state.fieldErrors.password}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-brand px-4 py-2.5 font-semibold text-surface transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}
