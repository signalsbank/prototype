import type { NextConfig } from "next";

function uploadBodySizeLimit(): `${number}mb` {
  const parsed = Number.parseFloat(process.env.UPLOAD_MAX_MB ?? "");
  const uploadMaxMb =
    Number.isFinite(parsed) && parsed > 0 ? parsed : 50;
  // Deja margen para el multipart y permite que un archivo apenas excedido
  // llegue a la Server Action y reciba un mensaje claro.
  return `${Math.ceil(uploadMaxMb) + 10}mb` as `${number}mb`;
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    authInterrupts: true,
    serverActions: {
      bodySizeLimit: uploadBodySizeLimit(),
    },
    // El proxy bufferea el cuerpo antes de la Server Action; sin este límite
    // las cargas de más de 10 MB quedarían truncadas.
    proxyClientMaxBodySize: uploadBodySizeLimit(),
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
