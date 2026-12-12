import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "next-themes";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#090c10" },
    { media: "(prefers-color-scheme: light)", color: "#e6ebf1" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL("https://kevineharlley.github.io"),
  title: "Kevin Eyram Harlley | Full-Stack Systems & Spatial HCI Architect",
  description:
    "Kevin Eyram Harlley — Full-Stack Systems & Spatial HCI Architect bridging neural signal pipelines, silicon synthesis, enterprise CPQ/ERP systems, and spatial 3D interfaces.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Kevin Eyram Harlley | Full-Stack Systems & Spatial HCI Architect",
    description:
      "Kevin Eyram Harlley — Full-Stack Systems & Spatial HCI Architect bridging neural signal pipelines, silicon synthesis, enterprise CPQ/ERP systems, and spatial 3D interfaces.",
    url: "https://kevineharlley.github.io",
    siteName: "Kevin Harlley Portfolio",
    locale: "en_US",
    type: "website",
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: "Kevin Eyram Harlley — Full-Stack Systems & Spatial HCI Architect",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kevin Eyram Harlley | Full-Stack Systems & Spatial HCI Architect",
    description:
      "Kevin Eyram Harlley — Full-Stack Systems & Spatial HCI Architect bridging neural signal pipelines, silicon synthesis, enterprise CPQ/ERP systems, and spatial 3D interfaces.",
    images: ["/opengraph-image.png"],
  },
};

const profileJsonLd = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  url: "https://kevineharlley.github.io/",
  name: "Kevin Eyram Harlley | Full-Stack Systems & Spatial HCI Architect",
  mainEntity: {
    "@type": "Person",
    name: "Kevin Eyram Harlley",
    url: "https://kevineharlley.github.io/",
    image: "https://kevineharlley.github.io/images/headshot.webp",
    jobTitle: "Full-Stack Systems & Spatial HCI Architect",
    description:
      "Full-Stack Systems & Spatial HCI Architect bridging neural signal pipelines, high-level silicon synthesis, enterprise CPQ/ERP systems, and spatial 3D interfaces.",
    alumniOf: [
      {
        "@type": "CollegeOrUniversity",
        name: "DePauw University",
      },
      {
        "@type": "CollegeOrUniversity",
        name: "Washington University in St. Louis",
      },
    ],
    sameAs: [
      "https://www.linkedin.com/in/kevin-harlley-07400a10a/",
      "https://github.com/kevineharlley",
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <ThemeProvider attribute="data-theme" defaultTheme="dark" enableSystem={false}>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-60 chip-card px-4 py-2 rounded text-sm font-mono text-primary-fg"
          >
            Skip to main content
          </a>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(profileJsonLd).replace(/</g, "\\u003c"),
            }}
          />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
