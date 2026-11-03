import type { Metadata } from "next";
import { APP_NAME } from "common";
import "@fontsource/geist/400.css";
import "@fontsource/geist/500.css";
import "@fontsource/geist/600.css";
import "@fontsource/geist-mono/400.css";
import "@fontsource/geist-mono/500.css";
import "@/components/glaze/styles.css";
import { GlazePortalProvider } from "@/lib/glaze/portal";

export const metadata: Metadata = {
  title: APP_NAME,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="glaze">
        <GlazePortalProvider>{children}</GlazePortalProvider>
      </body>
    </html>
  );
}
