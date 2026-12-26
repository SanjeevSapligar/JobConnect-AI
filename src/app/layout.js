import './globals.css';

export const metadata = {
  title: 'JobConnect AI | Recruitment & Staffing',
  description:
    'AI-powered recruitment and staffing platform connecting BPO talent with employers across India.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
