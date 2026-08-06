import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "ניהול עובדים ומשמרות",
  description: "מערכת ניהול עובדים ושליחת טפסי משמרות",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="he" dir="rtl" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster
          position="top-center"
          dir="rtl"
          toastOptions={{ style: { fontSize: "1.1rem" } }}
        />
      </body>
    </html>
  );
}
