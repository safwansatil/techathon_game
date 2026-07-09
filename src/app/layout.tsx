import type { Metadata } from 'next';
import './globals.css';
import FullscreenHandler from '@/components/FullscreenHandler';
import AudioToggle from '@/components/AudioToggle';

export const metadata: Metadata = {
  title: 'techathon_games | Arcade Corner',
  description: 'National Robotics Festival Arcade Corner - play bouncebot and botGo!',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="crt-screen" suppressHydrationWarning>
        <AudioToggle />
        <FullscreenHandler />
        {children}
      </body>
    </html>
  );
}
