import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Space_Grotesk, Syne, Atkinson_Hyperlegible } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
  weight: ["700", "800"],
});

const atkinsonHyperlegible = Atkinson_Hyperlegible({
  variable: "--font-atkinson",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "Pop Hop – Flea Market Platform",
  description: "The digital home for flea market vendors and organizers in Angeles City, Pampanga.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const appearance = await cookies();
  const theme = appearance.get("ph-theme")?.value === "dark" ? "dark" : "light";
  const font = appearance.get("ph-font")?.value === "readable" ? "readable" : "default";

  return (
    <html
      lang="en"
      data-theme={theme}
      data-font={font}
      className={`${spaceGrotesk.variable} ${syne.variable} ${atkinsonHyperlegible.variable} h-full`}
    >
      <body className="min-h-full flex flex-col">
        <Navbar />
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
