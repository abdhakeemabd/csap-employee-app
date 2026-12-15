import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

/** Onest is the typeface of the Figma redesign (measured against its text boxes). */
const onest = Onest({ variable: "--font-sans", subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "CSAP Suite — Employee", template: "%s · CSAP Suite" },
  description: "Attendance, leave, salary and requests for CSAP ERP employees.",
  applicationName: "CSAPSUITE",
  appleWebApp: { capable: true, title: "CSAPSUITE", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#09080e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${onest.variable} dark h-full antialiased`} suppressHydrationWarning>
      <body className="bg-app-glow min-h-full" style={{ ["--font-heading" as string]: "var(--font-sans)" }}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
