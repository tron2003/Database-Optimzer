import type { Metadata } from "next";
import "@fontsource-variable/figtree";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import "./zen.css";
import { Providers } from "@/components/Providers";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = {
  title: "Database Optimizer",
  description:
    "Real-time PostgreSQL performance analytics with reviewed, approval-gated optimization.",
  icons: { icon: "/favicon.svg" },
};

// Migrate the previous light/dark preference before first paint.
const THEME_INIT = `(function(){
  try {
    var id = localStorage.getItem('dbopt.theme');
    if (!id && matchMedia('(prefers-color-scheme:dark)').matches) id = 'sumi';
    document.documentElement.dataset.theme = id === 'dark' ? 'sumi' :
      ['sakura','indigo','sumi'].includes(id) ? id : 'moss';
  } catch(e) {}
})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
