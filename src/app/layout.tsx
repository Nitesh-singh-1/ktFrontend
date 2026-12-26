import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import UpdateNotification from "./components/layout/UpdateNotification";
import BuildExpiryGuard from "./components/layout/BuildExpiryGuard";
import { ThemeProvider } from "@/context/ThemeContext";
import { ToastProvider } from "@/context/ToastContext";
import { SweetAlertProvider } from "@/app/components/ui/SweetAlert";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FleetPulse TMS - Multi-Tenant Transport & Logistics SaaS Platform",
  description: "Enterprise multi-tenant cloud platform for logistics, freight operations, consignment tracking, automated GST billing, and fleet intelligence.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        {/*
          Appearance is restored before first paint. This is a static export, so the
          HTML ships with no palette on it; without this the page paints light, then
          React hydrates and repaints dark — a white flash on every navigation for
          anyone using dark mode. Inline and synchronous is the only way to beat paint.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var d=document.documentElement,
p=localStorage.getItem("kt_app_palette"),m=localStorage.getItem("kt_app_mode"),l=localStorage.getItem("kt_app_theme");
if(!p&&l){var L={"dark-blue":["light-blue","dark"]}[l];if(L){p=L[0];m=L[1];}else{p=l;}}
if(p)d.setAttribute("data-theme",p);
var dark=m==="dark"||((m==="system"||!m)&&false);
if(m==="system")dark=window.matchMedia("(prefers-color-scheme: dark)").matches;
if(dark){d.classList.add("dark");d.style.colorScheme="dark";}}catch(e){}})();`,
          }}
        />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} min-h-full flex flex-col antialiased`}>
        <ThemeProvider>
          <ToastProvider>
            <SweetAlertProvider>
              <BuildExpiryGuard>
                {children}
              </BuildExpiryGuard>
              <UpdateNotification />
            </SweetAlertProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
