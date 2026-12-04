import { NextResponse } from "next/server";
import { recordAuditEvent } from "@/lib/audit";
import { getSession } from "@/lib/auth";
import { prepareSignalDownload } from "@/lib/download";

type DownloadRouteProps = {
  params: Promise<{ id: string }>;
};

function redirectToSignal(request: Request, id: string, code: string) {
  const url = new URL(`/signals/${encodeURIComponent(id)}`, request.url);
  url.searchParams.set("download", code);
  return NextResponse.redirect(url);
}

export async function GET(request: Request, { params }: DownloadRouteProps) {
  const { id } = await params;
  const session = await getSession();

  if (!session) {
    await recordAuditEvent({
      actor: "anónimo",
      action: "download.edf",
      target: id,
      result: "denied",
      detail: "descarga sin sesión",
    });

    const login = new URL("/login", request.url);
    login.searchParams.set("next", `/signals/${id}`);
    return NextResponse.redirect(login);
  }

  const result = await prepareSignalDownload({ id, actor: session.username });

  if (!result.ok) {
    if (result.code === "NOT_FOUND") {
      return new NextResponse(result.message, {
        status: 404,
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "no-store",
        },
      });
    }

    const code =
      result.code === "HASH_MISMATCH"
        ? "hash"
        : result.code === "UNSANITIZED"
          ? "unsafe"
          : result.code === "DELETED"
            ? "deleted"
            : result.code === "MISSING_FILE"
              ? "missing"
              : result.code === "INVALID_FILENAME"
                ? "invalid"
                : "error";

    return redirectToSignal(request, id, code);
  }

  return new NextResponse(new Uint8Array(result.bytes), {
    status: 200,
    headers: {
      "content-type": "application/octet-stream",
      "content-length": String(result.bytes.byteLength),
      "content-disposition": `attachment; filename="${result.record.filename}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "x-signal-verified-at": result.verifiedAt,
    },
  });
}
