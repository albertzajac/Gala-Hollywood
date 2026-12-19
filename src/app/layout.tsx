import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gala Hollywood",
  description: "Oficjalna strona wydarzenia Gala Hollywood i rejestracji uczestników.",
};

export const viewport: Viewport = {
  themeColor: "#171111",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pl">
      <body>
        <Script id="home-reload-scroll" strategy="beforeInteractive">{`
          (function () {
            if (location.pathname !== "/") return;
            var entry = performance.getEntriesByType("navigation")[0];
            if (!(entry ? entry.type === "reload" : performance.navigation && performance.navigation.type === 1)) return;
            if ("scrollRestoration" in history) history.scrollRestoration = "manual";
            if (location.hash) history.replaceState(history.state, "", location.pathname + location.search);
            function top() { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); }
            top();
            window.addEventListener("pageshow", function () {
              top();
              requestAnimationFrame(function () { top(); requestAnimationFrame(function () {
                top();
                if ("scrollRestoration" in history) history.scrollRestoration = "auto";
              }); });
            }, { once: true });
          })();
        `}</Script>
        {children}
      </body>
    </html>
  );
}
