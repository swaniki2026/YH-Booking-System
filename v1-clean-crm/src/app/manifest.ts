import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Yash Honda Booking System",
    short_name: "Yash Honda",
    description: "Booking and delivery workflow for Yash Honda",
    start_url: "/home",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#CC0000",
    icons: [
      { src: "/brand/honda-logo.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/brand/honda-logo-white.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
