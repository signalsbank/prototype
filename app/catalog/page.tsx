import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";

export const metadata: Metadata = {
  title: "Catálogo",
  description: "Catálogo de señales EDF/EDF+ del prototipo BioSignal.",
};

export default function CatalogPage() {
  return (
    <PlaceholderPage
      titulo="Catálogo de señales"
      descripcion="Aquí se listarán, buscarán y filtrarán las señales EDF/EDF+ del dataset sintético local."
      issue={5}
    />
  );
}
