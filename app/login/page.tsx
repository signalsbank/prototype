import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";

export const metadata: Metadata = {
  title: "Acceso",
  description: "Acceso de demostración al prototipo BioSignal.",
};

export default function LoginPage() {
  return (
    <PlaceholderPage
      titulo="Acceso al prototipo"
      descripcion="Aquí estará el login de demostración con los roles Administrador y Consultor."
      issue={4}
    />
  );
}
