import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "react-hot-toast";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import Header from "../components/homepage/header";
import Footer from "../components/homepage/footer";
import POIGalleryProvider from "../components/POIGalleryProvider";
import SiteChrome from "@/components/SiteChrome";
import { QueryProvider } from "@/components/utility/tanstack/queryProvider";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { themeInitScript } from "@/lib/themeScript";
import { SITE_URL, SITE_NAME, DEFAULT_OG_IMAGE, ldJson } from "@/lib/seo";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: `${SITE_NAME} – Turn your trip photos into interactive travel maps`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Upload your travel photos and My Trip Maps reads their GPS location and date to pin every moment on a map. Relive your trips, share them with one link, and discover places from other travelers.",
  creator: SITE_NAME,
  publisher: SITE_NAME,
  formatDetection: { email: false, address: false, telephone: false },
  // No site-wide canonical: each page declares its own. (A root canonical of "/"
  // would tell search engines every page is a duplicate of the homepage.)
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: SITE_NAME,
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    images: [DEFAULT_OG_IMAGE],
  },
  robots: { index: true, follow: true },
  ...(process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION
    ? { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION } }
    : {}),
  other: { "color-scheme": "light dark" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="tripmaps" suppressHydrationWarning>
      <head>
        {/* Apply saved / system theme before first paint to avoid a flash */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#fbfaf7" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#141b26" />
        {/* Google tag (gtag.js) */}
        <Script async src="https://www.googletagmanager.com/gtag/js?id=G-85N88R6TMT"></Script>
        <Script id="google-analytics">
          {`window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());

          gtag('config', 'G-85N88R6TMT');`}
        </Script>
        {/* Site-wide structured data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: ldJson([
              {
                "@context": "https://schema.org",
                "@type": "Organization",
                "@id": `${SITE_URL}/#organization`,
                name: SITE_NAME,
                url: SITE_URL,
                logo: `${SITE_URL}/tripmap.webp`,
                description: "Turn travel photos into interactive maps you can share.",
                contactPoint: {
                  "@type": "ContactPoint",
                  contactType: "customer service",
                  email: "contact@mytripmaps.com",
                },
              },
              {
                "@context": "https://schema.org",
                "@type": "WebSite",
                "@id": `${SITE_URL}/#website`,
                name: SITE_NAME,
                url: SITE_URL,
                publisher: { "@id": `${SITE_URL}/#organization` },
                potentialAction: {
                  "@type": "SearchAction",
                  target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/maps?q={search_term_string}` },
                  "query-input": "required name=search_term_string",
                },
              },
            ]),
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased flex flex-col min-h-screen w-full bg-base-100 text-base-content`}
      >
        <ErrorBoundary>
          <QueryProvider>
            <Toaster
              position={"top-center"}
              toastOptions={{
                duration: 4000,
                className: "!bg-base-100 !text-base-content !border !border-base-300 !shadow-lg !rounded-xl",
                style: {
                  padding: "0.875rem 1.125rem",
                  fontSize: "0.875rem",
                  fontWeight: "500",
                  maxWidth: "24rem",
                },
                success: {
                  iconTheme: {
                    primary: "var(--color-success)",
                    secondary: "var(--color-success-content)",
                  },
                },
                error: {
                  iconTheme: {
                    primary: "var(--color-error)",
                    secondary: "var(--color-error-content)",
                  },
                },
              }}
            />

            <SiteChrome>
              <Header />
            </SiteChrome>
            <main className="flex-grow pb-20 md:pb-0">{children}</main>
            <div id="modal-root" />
            <POIGalleryProvider />
            <SiteChrome>
              <Footer />
            </SiteChrome>
          </QueryProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
