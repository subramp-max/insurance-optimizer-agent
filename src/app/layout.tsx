import type { Metadata } from 'next';
import { Auth0Provider } from '@auth0/nextjs-auth0/client';
import { Toaster } from 'sonner';
import './globals.css';

export const metadata: Metadata = {
  title: 'Insurance Optimizer Agent',
  description: 'AI-powered car insurance comparison and recommendations',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Auth0Provider>
          {children}
          <Toaster richColors position="top-right" />
        </Auth0Provider>
      </body>
    </html>
  );
}
