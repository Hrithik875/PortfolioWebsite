import type { Metadata, Viewport } from "next";
import "./globals.css";
import "lenis/dist/lenis.css";
import { nohemi } from "@/lib/fonts";
import { SITE_URL } from "@/lib/site";
import { PROFILE } from "@/data/portfolio-data";
import { FontGate } from "@/components/FontGate";
import { ThemeProvider } from "@/components/ThemeProvider";
import { IntroProvider } from "@/context/IntroContext";
import { LenisProvider } from "@/components/LenisProvider";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { PreventZoom } from "@/components/PreventZoom";
import { PageTransition } from "@/components/PageTransition";
import { Analytics } from '@vercel/analytics/next';

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: "Hrithik", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
  title: {
    default: "Hrithik | AI/ML engineer",
    template: "%s | Hrithik",
  },
  description:
    "AI/ML engineering student at BMSCE building retrieval, streaming ML and evaluation systems with measured results. Projects, research methodology and leadership.",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/icon.png",
  },
};

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${SITE_URL}/#person`,
      name: PROFILE.fullName,
      url: SITE_URL,
      email: `mailto:${PROFILE.email}`,
      affiliation: { "@type": "CollegeOrUniversity", name: "B. M. S. College of Engineering" },
      sameAs: [PROFILE.github, PROFILE.linkedin],
    },
    { "@type": "WebSite", url: SITE_URL, name: PROFILE.name, author: { "@id": `${SITE_URL}/#person` } },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-fonts="pending"
      suppressHydrationWarning
      className={`intro-loading ${nohemi.variable}`}
    >
      <head>
        <noscript>
          <style>{`html[data-fonts="pending"] body{visibility:visible}`}</style>
        </noscript>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              // Disable automatic scroll restoration so refreshed pages boot at the top without snapping
              try {
                if ('scrollRestoration' in history) {
                  history.scrollRestoration = 'manual';
                }
                window.scrollTo(0, 0);
              } catch(e) {}

              try {
                window.addEventListener('beforeunload', function() {
                  try {
                    if ('scrollRestoration' in history) {
                      history.scrollRestoration = 'manual';
                    }
                    window.scrollTo(0, 0);
                  } catch(e) {}
                });
              } catch(e) {}

              try {
                if (
                  window.location.pathname !== '/' ||
                  (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
                ) {
                  document.documentElement.classList.remove('intro-loading');
                }
              } catch(e) {}

              // Early zoom prevention before hydration
              try {
                window.addEventListener('wheel', function(e) {
                  if (e.ctrlKey || e.metaKey) e.preventDefault();
                }, { passive: false, capture: true });
                window.addEventListener('keydown', function(e) {
                  if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '-' || e.key === '=' || e.key === '_' || e.key === '0')) {
                    e.preventDefault();
                  }
                }, { capture: true });
              } catch(e) {}
            `,
          }}
        />
      </head>
      <body suppressHydrationWarning className="relative antialiased min-h-screen flex flex-col bg-transparent text-[color:var(--text-primary)] overflow-x-clip">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }} />
        <FontGate />
        <PreventZoom />
        <ThemeProvider>
          <IntroProvider>
            <LenisProvider>
              {/* <GlobalBackgroundLoader /> */}

              <PageTransition>
                <Navbar />

                <div id="page-shell" className="flex-1 w-full flex flex-col relative">
                  <div id="page-content" className="flex-1 w-full flex flex-col relative">
                    <main className="flex-1 w-full relative z-[1]">
                      <ErrorBoundary>
                        {children}
                      </ErrorBoundary>
                    </main>

                    <Footer />
                  </div>
                </div>
              </PageTransition>
            </LenisProvider>
          </IntroProvider>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}