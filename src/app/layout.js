import './globals.css';
import PwaRegister from './pwa-register';

export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export const metadata = {
  title: 'JobConnect AI | Recruitment & Staffing',
  description:
    'AI-powered recruitment and staffing platform connecting BPO talent with employers across India.',
  manifest: '/manifest.webmanifest',
  applicationName: 'JobConnect AI',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'JobConnect' },
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}<PwaRegister /></body>
    </html>
  );
}
