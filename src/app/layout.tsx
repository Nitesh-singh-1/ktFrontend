import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import UpdateNotification from "./components/layout/UpdateNotification";
import BuildExpiryGuard from "./components/layout/BuildExpiryGuard";
import { ThemeProvider } from "@/context/ThemeContext";
import { ToastProvider } from "@/context/ToastContext";
import { SweetAlertProvider } from "@/app/components/ui/SweetAlert";

const inter = Inter({
  variable: "--font-inter",
  // latin-ext is not optional here: the rupee sign (U+20B9) lives in that range, not in
  // latin. Declared-but-not-preloaded means every amount on the page paints in the Arial
  // fallback and then swaps once the browser discovers it needs the glyph — a visible
  // mismatch between the ₹ and the digits beside it.
  subsets: ["latin", "latin-ext"],
  // 900 is required: font-black is used on 89 elements, including every KPI figure.
  // Without a real face the browser synthesises one, which is what "off" looks like.
  weight: ["400", "500", "600", "700", "800", "900"],
  display: "swap",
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
      <body className={`${inter.variable} min-h-full flex flex-col antialiased`}>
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
