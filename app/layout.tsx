import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Provider from "./components/theme-provider";
import { cn } from "@/lib/utils";
import { TooltipProvider } from "@/components/ui/tooltip"

const heuvel = localFont({
  src:"./assets/font/heuvel-grotesk.woff2",
  display: "swap",
  variable: "--font-heuvel",
});

const opensauce = localFont({
  src: [
    {
      path: "./assets/font/open-sauce.woff2",
      weight: "400",
      style: "normal"
    },
    {
      path: "./assets/font/open-sauce-bold.woff2",
      weight: "700",
      style: "normal"
    }
  ],
  display: "swap",
  variable: "--font-open",
});


export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "https://atharv.site"
  ),
  title: {
    default: "Atharv Remeshan",
    template: "%s | Atharv Remeshan",
  },
  description: "Full-stack developer building scalable products with a focus on product design, system architecture, and creating impactful user experiences.",
  keywords: ["Atharv Remeshan", "Atharv", "Remeshan", "Portfolio", "Full-stack Developer", "Software Engineer", "Product Design", "System Architecture"],
  authors: [{ name: "Atharv Remeshan" }],
  creator: "Atharv Remeshan",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://atharv.site",
    title: "Atharv Remeshan",
    description: "Full-stack developer building scalable products with a focus on product design, system architecture, and creating impactful user experiences.",
    siteName: "Atharv Remeshan",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Atharv Remeshan Portfolio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Atharv Remeshan",
    description: "Full-stack developer building scalable products with a focus on product design, system architecture, and creating impactful user experiences.",
    creator: "@atharv_rem",
    images: ["/twitter-og-image.png"],
  },
  icons: {
    icon: "/favicon.ico",
  },
};

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Atharv Remeshan",
  url: "https://atharv.site",
  description:
    "Full-stack developer building scalable products with a focus on product design, system architecture, and creating impactful user experiences.",
  sameAs: [
    "https://github.com/atharv-rem",
    "https://x.com/atharv_rem",
    "https://www.instagram.com/atharv_remeshan/",
    "https://www.linkedin.com/in/atharv-rem/",
  ],
};

export default function RootLayout({  children,}: Readonly<{children: React.ReactNode;}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("h-full", "antialiased", heuvel.variable, opensauce.variable, "font-sans")}
      
    >
      <head>
        <script
            src="https://cdn.databuddy.cc/databuddy.js"
            data-client-id="bcdeecc5-22fe-472e-a2cb-02a3f5b580f4"
            data-track-web-vitals="true"
            data-track-errors="true"
            data-track-outgoing-links="true"
            crossOrigin="anonymous"
            async
          ></script>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd).replace(/</g, "\\u003c") }}
        />
      </head>
        <body>
          <Provider>
          <TooltipProvider>
          {children}
          </TooltipProvider>
          </Provider>
        </body>
    </html>
  );
}
