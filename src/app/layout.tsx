import type { Metadata, Viewport } from 'next';
import { Anek_Bangla, Reenie_Beanie } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { AuthProvider } from '@/context/AuthContext';
import { AUTHOR, SITE_URL } from '@/lib/site';
import './globals.css';

// One family for both Bangla and Latin, so mixed sentences sit on the same line.
const anek = Anek_Bangla({ subsets: ['bengali', 'latin'], variable: '--font-anek' });
// Only used for the handwriting on the sample prescription.
const hand = Reenie_Beanie({ weight: '400', subsets: ['latin'], variable: '--font-hand', preload: false });

const SITE_TITLE = 'MedicoDocs by Abdullah Ibne Ali: prescriptions and lab reports in one place';
const SITE_DESCRIPTION =
  'Photograph a prescription or lab report and keep the medicines, doses and results typed out, searchable and ready for the next doctor. Free to use.';
const OG_IMAGE = {
  url: '/share-image.png',
  width: 1200,
  height: 630,
  alt: 'Medico Bot beside a sample handwritten prescription and the medicines typed out from it',
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: '%s | MedicoDocs' },
  description: SITE_DESCRIPTION,
  applicationName: 'MedicoDocs',
  authors: [{ name: AUTHOR.name, url: AUTHOR.url }],
  creator: AUTHOR.name,
  alternates: { canonical: '/' },
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    siteName: 'MedicoDocs',
    images: [OG_IMAGE],
    locale: 'en_US',
    type: 'website',
  },
  twitter: { card: 'summary_large_image', title: SITE_TITLE, description: SITE_DESCRIPTION, images: [OG_IMAGE] },
};

export const viewport: Viewport = {
  themeColor: '#8F1D2C',
  width: 'device-width',
  initialScale: 1,
  // The keyboard shrinks the page instead of covering the chat box.
  interactiveWidget: 'resizes-content',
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
          <ConfirmDialog />
        </AuthProvider>
      </body>
    </html>
  );
}
