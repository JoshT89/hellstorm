import type { Metadata, Viewport } from 'next';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/barlow-condensed/latin-900.css';
import '@fontsource/rajdhani/latin-600.css';
import '@fontsource/rajdhani/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './style.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#110e0f'
};

export const metadata: Metadata = {
  title: 'HELLFRONT — Mars 2089',
  description: "A free, single-player tower defence campaign. Hold the Martian line against the legions of the Rift."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
