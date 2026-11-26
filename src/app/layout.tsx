import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { SiteLaunchIntro } from "@/components/ui/SiteLaunchIntro";
import { loadOfficialLogoSvg } from "@/lib/brand-svg";
import { THEME_STORAGE_KEY } from "@/lib/theme/tokens";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PRISMIX Cloud Recall",
  description:
    "Cloud library, scene management, preset storage, and device synchronization for the PRISMIX digital audio mixer ecosystem.",
  icons: {
    icon: "/brand/logo-mark.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const THEME_INIT_SCRIPT = `(function(){try{var k='${THEME_STORAGE_KEY}';var p=localStorage.getItem(k);var m='dark';if(p==='light'||p==='dark'){m=p;}else if(p==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches){m='light';}document.documentElement.dataset.theme=m;}catch(e){document.documentElement.dataset.theme='dark';}try{var r=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(!r&&location.pathname!=='/welcome'&&sessionStorage.getItem('prismix_launch_intro_v1')!=='1'){document.documentElement.dataset.launchIntro='pending';}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const logoSvgMarkup = loadOfficialLogoSvg();

  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} h-full`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full overflow-x-clip bg-[var(--background)] text-[var(--text-primary)] antialiased">
        <ThemeProvider>
          <SiteLaunchIntro logoSvgMarkup={logoSvgMarkup} />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
