import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Focus — 沉浸式专注',
  description: '本地化的沉浸式专注计时器，液态玻璃风 UI + 可拓展场景。',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="h-full antialiased" suppressHydrationWarning>
        <main className="h-full">{children}</main>
      </body>
    </html>
  );
}
