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
    <>
      <PlaceholderPage
        titulo={`Ficha de señal: ${id}`}
        descripcion="La ficha completa con metadatos académicos y canales se implementará en la issue #6. La consulta es pública y no requiere iniciar sesión."
        issue={6}
      />
      <div
        id="visor"
        className="mx-auto max-w-3xl scroll-mt-24 px-4 pb-16 sm:px-6"
      >
        <section className="rounded-lg border border-line bg-surface-alt p-6">
          <h2 className="text-lg font-semibold">Visualizador</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            El visualizador interactivo de esta señal se implementará en la issue
            #7.
          </p>
        </section>
      </div>
    </>
  );
}
