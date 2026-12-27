import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
export const metadata: Metadata = { title: "Attendance Dashboard", description: "Students, daily attendance marking, monthly reports and CSV export — Next.js, TypeScript, Tailwind CSS and Neon Postgres." };
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
