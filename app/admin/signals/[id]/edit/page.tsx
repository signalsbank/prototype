import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireAdmin } from "@/lib/auth";

export const instant = false;

export const metadata: Metadata = {
  title: "Editar señal",
  description: "Edición de metadatos y baja lógica de una señal del prototipo.",
};

type EditSignalPageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditSignalPage({ params }: EditSignalPageProps) {
  await requireAdmin();
  const { id } = await params;

  return (
    <PlaceholderPage
      titulo={`Editar señal: ${id}`}
      descripcion="La edición de metadatos, la baja lógica y la restauración se implementarán en la issue #10."
      issue={10}
    />
  );
}
