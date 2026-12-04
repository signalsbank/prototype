import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { readCatalog } from "@/lib/catalog";

const EDF_DIR = path.join(process.cwd(), "public", "edf");
const EDF_FILENAME = /^[A-Za-z0-9][A-Za-z0-9._-]*\.edf$/;

type FileRouteProps = {
  params: Promise<{ filename: string }>;
};

export async function GET(_request: Request, { params }: FileRouteProps) {
  const { filename } = await params;

  if (!EDF_FILENAME.test(filename)) {
    return new NextResponse("Nombre de archivo no válido.", { status: 400 });
  }

  // Esta ruta alimenta el visor público. Solo entrega archivos catalogados,
  // sanitizados y visibles; la descarga auditada se hace en /download/[id].
  const [session, records] = await Promise.all([getSession(), readCatalog()]);
  const record = records.find((item) => item.filename === filename);

  if (
    !record ||
    !record.sanitized ||
    (record.status === "deleted" && session?.role !== "admin")
  ) {
    return new NextResponse("Archivo no encontrado.", { status: 404 });
  }

  try {
    const bytes = await readFile(
      /* turbopackIgnore: true */ path.join(EDF_DIR, filename),
    );

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "content-type": "application/octet-stream",
        "content-length": String(bytes.byteLength),
        "content-disposition": `inline; filename="${filename}"`,
        "cache-control": "private, max-age=0, must-revalidate",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return new NextResponse("Archivo no encontrado.", { status: 404 });
    }
    return new NextResponse("No se pudo leer el archivo.", { status: 500 });
  }
}
