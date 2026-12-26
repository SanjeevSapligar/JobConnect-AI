
export const metadata = {
  title: 'JobConnect AI | Recruitment & Staffing',
  description: 'AI-powered recruitment and staffing platform connecting BPO talent with employers across India.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{
        margin: 0,
        padding: 0,
        fontFamily: 'Arial, sans-serif',
        background: '#071522',
        color: '#eef6fa'
      }}>
        {children}
      </body>
    </html>
  );
}
