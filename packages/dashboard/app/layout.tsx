import type { Metadata } from "next";
import { APP_NAME, THEME_KEY } from "common";
import "@fontsource/geist/400.css";
import "@fontsource/geist/500.css";
import "@fontsource/geist/600.css";
import "@fontsource/geist-mono/400.css";
import "@fontsource/geist-mono/500.css";
import "@/components/glaze/styles.css";
import "./overrides.css";
import { GlazePortalProvider } from "@/lib/glaze/portal";

export const metadata: Metadata = {
  title: APP_NAME,
};

// Glaze only reads data-theme. Runs before first paint so dark never flashes light: the choice saved by ThemeMenu,
// else the system setting, followed live while nothing is saved.
const applyTheme = `(() => {
  const m = matchMedia("(prefers-color-scheme: dark)");
  const set = () => {
    let t = null;
    try { t = localStorage.getItem(${JSON.stringify(THEME_KEY)}); } catch {}
    if (t !== "light" && t !== "dark") t = m.matches ? "dark" : "light";
    document.documentElement.dataset.theme = t;
  };
  set();
  m.addEventListener("change", set);
})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: applyTheme }} />
      </head>
      <body className="glaze">
        <GlazePortalProvider>{children}</GlazePortalProvider>
      </body>
    </html>
  );
}
