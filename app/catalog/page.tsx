import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";

export const instant = false;

export const metadata: Metadata = {
  title: "Catálogo",
  description: "Catálogo público de señales EDF/EDF+ del prototipo BioSignal.",
};

export default function CatalogPage() {
  return (
    <PlaceholderPage
      titulo="Catálogo de señales"
      descripcion="Aquí se listarán, buscarán y filtrarán las señales EDF/EDF+ del dataset sintético local. La consulta es pública y no requiere iniciar sesión."
      issue={5}
    />
  );
}
