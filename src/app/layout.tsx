import { Suspense } from "react";
import type { Metadata } from "next";
import "./globals.css";
import { TopLoader } from "@/components/shared/top-loader";
import { getBaseUrl } from "@/lib/api";

const description = "Patients, appointments and finances for your clinic.";

// The shared-link picture comes from app/opengraph-image.tsx; metadataBase makes its URL absolute
export const metadata: Metadata = {
  metadataBase: new URL(getBaseUrl()),
  title: "BienSync",
  description,
  applicationName: "BienSync",
  openGraph: { type: "website", siteName: "BienSync", title: "BienSync", description },
  twitter: { card: "summary_large_image", title: "BienSync", description },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        {/* useSearchParams needs a Suspense boundary so pages stay server-rendered */}
        <Suspense fallback={null}>
          <TopLoader />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
