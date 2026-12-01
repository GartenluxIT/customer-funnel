import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import DashboardTabs from "./dashboard-tabs";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Customer Funnel",
  description: "Inzichten in de customer journey van leads en klanten",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <DashboardTabs />
        {children}
      </body>
    </html>
  );
}
