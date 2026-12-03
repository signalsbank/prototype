"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authenticate, createSession, destroySession } from "@/lib/auth";

export type LoginActionState = {
  status: "idle" | "error" | "locked";
  message?: string;
  fieldErrors?: {
    username?: string;
    password?: string;
  };
  next: string;
};

function safeNext(value: FormDataEntryValue | null): string {
  if (typeof value !== "string") return "/catalog";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/catalog";
  }
  if (value === "/login" || value.startsWith("/login?")) return "/catalog";
  return value;
}

function stringField(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value : "";
}

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const next = safeNext(formData.get("next"));
  const username = stringField(formData.get("username")).trim();
  const password = stringField(formData.get("password"));

  const fieldErrors: LoginActionState["fieldErrors"] = {};
  if (!username) fieldErrors.username = "Ingrese el usuario de demostración.";
  if (!password) fieldErrors.password = "Ingrese la contraseña.";

  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", fieldErrors, next };
  }

  const result = await authenticate(username, password);
  if (!result.ok) {
    return {
      status: result.reason === "locked" ? "locked" : "error",
      message: result.message,
      next,
    };
  }

  await createSession(result.user);
  revalidatePath("/", "layout");
  redirect(next);
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  revalidatePath("/", "layout");
  redirect("/");
}
