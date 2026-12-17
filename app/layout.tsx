import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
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
  title: "Gartenlüx Marketingfunnel",
  description: "Inzichten in de klantreis van leads en klanten",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Suspense
          fallback={
            <nav aria-label="Dashboard" className="border-b border-gray-200">
              <div className="mx-auto max-w-[1800px] px-4 lg:px-8 py-3 text-sm text-gray-500">
                Navigatie laden...
              </div>
            </nav>
          }
        >
          <DashboardTabs />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
