import type { Metadata, Viewport } from 'next';
import { Anek_Bangla, Reenie_Beanie } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '@/context/AuthContext';
import './globals.css';

// One family for both Bangla and Latin, so mixed sentences sit on the same line.
const anek = Anek_Bangla({ subsets: ['bengali', 'latin'], variable: '--font-anek' });
// Only used for the handwriting on the sample prescription.
const hand = Reenie_Beanie({ weight: '400', subsets: ['latin'], variable: '--font-hand', preload: false });

const SITE_URL = 'https://medicodocs-ab.vercel.app';
const SITE_DESCRIPTION =
  'Photograph a prescription or lab report and keep the medicines, doses and results typed out, searchable and ready for the next doctor. Free to use.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'MedicoDocs by AB',
  description: SITE_DESCRIPTION,
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/logo.png', type: 'image/png' },
      { url: '/favicon.ico', type: 'image/x-icon' },
    ],
    shortcut: '/logo.png',
    apple: '/icon-192.png',
  },
  openGraph: {
    title: 'MedicoDocs — Every prescription, one private history.',
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: 'MedicoDocs',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'MedicoDocs — AI-powered prescription vault',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MedicoDocs — Every prescription, one private history.',
    description: SITE_DESCRIPTION,
    images: ['/og-image.png'],
  },
};

export const viewport: Viewport = {
  themeColor: '#8F1D2C',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${anek.variable} ${hand.variable}`} suppressHydrationWarning>
      <body
        className="min-h-screen"
        suppressHydrationWarning
      >
        <AuthProvider>
          <Toaster
            position="top-center"
            toastOptions={{
              duration: 3000,
              style: {
                background: '#FFFFFF',
                color: '#17201D',
                borderRadius: '6px',
                border: '1px solid #E2E8F0',
                fontSize: '0.95rem',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
              },
            }}
          />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
