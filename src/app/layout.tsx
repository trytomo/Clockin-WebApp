import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Tempo Timesheet", template: "%s - Tempo" },
  description: "Simple, GPS-verified attendance for modern teams.",
};

export const viewport: Viewport = { themeColor: "#ebefff", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
