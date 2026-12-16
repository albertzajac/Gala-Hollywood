import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hollywood Gala — wieczór wielkiego kina",
  description: "Oficjalna strona wydarzenia Hollywood Gala i rejestracji uczestników.",
};

export const viewport: Viewport = {
  themeColor: "#171111",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pl">
      <body>{children}</body>
    </html>
  );
}
