import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Family Museum — Eternizando Memórias",
    short_name: "Family Museum",
    description:
      "Conhecer o passado para vivenciar o futuro. Guarde fotos, vídeos e histórias em áudio das lembranças da família.",
    start_url: "/museu",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F5EFE6",
    theme_color: "#9A5B2C",
    lang: "pt-BR",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
