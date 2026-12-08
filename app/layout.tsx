import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Chemical Manufacturing Intelligence',
  description: 'Product research, process development and quality documentation platform',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
