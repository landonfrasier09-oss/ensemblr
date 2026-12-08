import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Ensemblr — Ensemble Practice',
  description: 'A smarter way to practice, improve, and perform together.'
};

export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body>{children}</body></html>;
}
