import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#060911',
};

export const metadata: Metadata = {
  title: 'R. Premadasa Stadium · 3D Sky View Cricket Ticketing',
  description:
    'Interactive 3D aerial-to-seat ticket booking platform for R. Premadasa International Cricket Stadium, Khettarama, Colombo, Sri Lanka.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased bg-[#060911] text-slate-100">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
