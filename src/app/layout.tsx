import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import { APP_NAME, CHILD_NAME } from "@/lib/brand";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["500", "700", "800"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: APP_NAME,
  description: `Daily homework and classwork for Mum and ${CHILD_NAME}, with Buddy along for the lesson.`,
  icons: { apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Study Buddy", statusBarStyle: "default" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${nunito.variable} h-full`}>
      <body className="min-h-full antialiased">{children}</body>
    </html>
  );
}
