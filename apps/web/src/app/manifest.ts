import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ForgeAI - Auto Viral Clipping",
    short_name: "ForgeAI",
    description: "Ubah Video Panjang Menjadi Klip Viral dalam Hitungan Menit.",
    start_url: "/home",
    display: "standalone",
    background_color: "#07060B",
    theme_color: "#EA4C89",
    icons: [
      { src: "/logo-cf.jpg", sizes: "1024x1024", type: "image/jpeg" },
    ],
  };
}
