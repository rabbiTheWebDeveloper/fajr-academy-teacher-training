import localFont from "next/font/local";
import "./globals.css";
import { BASE_URL } from "@/constant";

// Anek Bangla (SIL Open Font License), one variable file per script. Real weights 100-800, so bold
// Bangla is drawn bold instead of being smeared by the browser. The two families are joined into
// one stack, --font-bangla, in globals.css.
const anekBangla = localFont({
  src: "../fonts/AnekBangla-bengali.woff2",
  weight: "100 800",
  variable: "--font-anek-bn",
  display: "swap",
  adjustFontFallback: false,
});
const anekLatin = localFont({
  src: "../fonts/AnekBangla-latin.woff2",
  weight: "100 800",
  variable: "--font-anek-latin",
  display: "swap",
  adjustFontFallback: false,
});

const SITE_URL = `https://${BASE_URL}`;

export const metadata = {
  metadataBase: new URL(SITE_URL),

  icons: {
    icon: [
      { url: '/fajr-logo.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [
      { url: '/fajr-logo.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/fajr-logo.png',
  },

  title: {
    default: "ফজর একাডেমি | Fajr Academy — Quran Teacher Training",
    template: "%s | ফজর একাডেমি",
  },

  description:
    "ফজর একাডেমির অনলাইন কুরআন টিচার ট্রেনিং প্রোগ্রামে যোগ দিন। দ্বীনে ফেরা আপুদের জন্য ঘরে বসে ৪টি সেশনে প্রশিক্ষিত হয়ে সার্টিফিকেট ও শিক্ষক হিসেবে কাজের সুযোগ পান। Fajr Academy — Balanced Education for Dunya and Akhirah.",

  keywords: [
    "ফজর একাডেমি",
    "Fajr Academy",
    "কুরআন টিচার ট্রেনিং",
    "Quran Teacher Training Bangladesh",
    "অনলাইন কুরআন শিক্ষক",
    "female quran teacher training",
    "online quran teaching job",
    "Islamic teacher training Bangladesh",
    "quran teacher certificate",
    "দ্বীনে ফেরা",
    "Islamic education online",
    "careers fajr academy",
  ],

  authors: [{ name: "Fajr Academy", url: SITE_URL }],
  creator: "Fajr Academy",
  publisher: "Fajr Academy",

  alternates: {
    canonical: "/",
    languages: {
      "bn-BD": "/",
    },
  },

  openGraph: {
    type: "website",
    locale: "bn_BD",
    alternateLocale: "en_US",
    url: SITE_URL,
    siteName: "Fajr Academy",
    title: "ফজর একাডেমি — অনলাইন কুরআন টিচার ট্রেনিং প্রোগ্রাম",
    description:
      "ঘরে বসেই ৪টি সেশনে প্রশিক্ষিত কুরআন টিচার হওয়ার সুযোগ। সার্টিফিকেট ও শিক্ষক নিয়োগ — ফজর একাডেমি।",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 1200,
        alt: "ফজর একাডেমি — Female Quran Teacher Training Program",
        type: "image/jpeg",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: "ফজর একাডেমি — অনলাইন কুরআন টিচার ট্রেনিং",
    description:
      "ঘরে বসেই প্রশিক্ষিত কুরআন টিচার হওয়ার সুযোগ। মাত্র ৪টি সেশন, সার্টিফিকেট ও নিশ্চিত কাজের সুযোগ।",
    images: ["/og-image.jpg"],
    site: "@FajrAcademy",
    creator: "@FajrAcademy",
  },

  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      noimageindex: false,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  verification: {
    google: "UVZxrX59NHGD8jZvXOZnbTUKlcWCquG9SE5e4x_xd-4"
    // yandex: "YOUR_YANDEX_VERIFICATION_CODE",
  },

  category: "education",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="bn"
      className={`${anekLatin.variable} ${anekBangla.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

