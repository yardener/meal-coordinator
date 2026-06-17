import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ארוחות לאחר לידה",
  description: "ארגון ארוחות לאמהות לאחר לידה",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <body className="min-h-screen" style={{ background: 'var(--background)' }}>
        <header className="border-b border-orange-100 sticky top-0 z-40" style={{ background: 'white' }}>
          <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
            <a href="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
              <span className="text-3xl">🍲</span>
              <div>
                <h1 className="text-xl font-bold" style={{ color: 'var(--primary)' }}>
                  ארוחות לאחר לידה
                </h1>
                <p className="text-sm text-gray-500">ארגון ארוחות לאמהות ביישוב</p>
              </div>
            </a>
          </div>
        </header>
        <main className="max-w-2xl mx-auto px-4 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
