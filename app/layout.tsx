import './globals.css';
import type { Metadata } from 'next';
import Navbar from '@/components/Navbar';
import { ProgressProvider } from '@/components/ProgressProvider';

export const metadata: Metadata = {
  title: 'SysDesign Dojo — System Design Practice',
  description: 'Practice HLD, LLD and classic system design interview problems with diagrams, trade-offs and progress tracking.',
};

export const viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAFAFA' },
    { media: '(prefers-color-scheme: dark)', color: '#14161C' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem('sdd-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}` }} /></head>
      <body>
        <ProgressProvider>
          <Navbar />
          <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
          <footer className="py-8 text-center text-xs text-slate-500">SysDesign Dojo · original educational content</footer>
        </ProgressProvider>
      </body>
    </html>
  );
}
