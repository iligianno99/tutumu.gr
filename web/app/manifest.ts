import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tutumu: Η πιο σύγχρονη εφαρμογή για το αυτοκίνητό σου",
    short_name: "Tutumu",
    description: "Υπενθυμίσεις για ΚΤΕΟ, ασφάλεια και service, συνεργεία με τιμές και κριτικές, ραντεβού online.",
    start_url: "/",
    display: "standalone",
    background_color: "#170a96",
    theme_color: "#170a96",
    lang: "el",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
