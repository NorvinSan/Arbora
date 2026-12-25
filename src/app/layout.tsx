import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Geist, Newsreader } from "next/font/google";
import { Toaster } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const newsreader = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"], variable: "--font-newsreader" });

export const metadata: Metadata = {
  title: { default: "Arbora", template: "%s · Arbora" },
  description: "Crea y explora tu árbol genealógico en un espacio privado.",
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8f5" },
    { media: "(prefers-color-scheme: dark)", color: "#0c1411" },
  ],
};

// Runs before paint so a saved theme never flashes. Keep in sync with theme-switch.tsx.
const themeScript = `try{var t=localStorage.getItem("arbora:theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={cn("font-sans", geist.variable, newsreader.variable)} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
