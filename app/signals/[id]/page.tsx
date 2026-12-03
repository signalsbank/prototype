import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";

export const instant = false;

export const metadata: Metadata = {
  title: "Ficha de señal",
  description: "Ficha pública de una señal EDF/EDF+ del prototipo BioSignal.",
};

type SignalPageProps = {
  params: Promise<{ id: string }>;
};

export default async function SignalPage({ params }: SignalPageProps) {
  const { id } = await params;

  return (
    <PlaceholderPage
      titulo={`Ficha de señal: ${id}`}
      descripcion="La ficha completa con metadatos académicos y canales se implementará en la issue #6. La consulta es pública y no requiere iniciar sesión."
      issue={6}
    />
  );
}
