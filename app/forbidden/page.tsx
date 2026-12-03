import type { Metadata } from "next";
import { ForbiddenView } from "@/components/forbidden-view";

export const metadata: Metadata = {
  title: "Acceso denegado",
  description: "El perfil autenticado no tiene permisos para esta sección.",
};

export default function ForbiddenPage() {
  return <ForbiddenView />;
}
