import type { MetadataRoute } from "next";
import { APP_NAME, CHILD_NAME } from "@/lib/brand";

// Lets the app be added to a phone's Home Screen; iPhones need that for notifications.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: "Study Buddy",
    description: `Daily homework and classwork for Mum and ${CHILD_NAME}.`,
    start_url: "/",
    display: "standalone",
    background_color: "#fff6ea",
    theme_color: "#7eb6ea",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
