import "./globals.css"

import type { ReactNode } from "react"
// import { ClerkProvider } from "@clerk/nextjs"  // BYPASS: deshabilitado para testing
import TRPCProvider from "@/trpc/Provider"

export const metadata = {
  title: "Video Editor (MVP)",
  description: "Cardboard-style editor scaffold"
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-zinc-950 text-zinc-50">
        <TRPCProvider>{children}</TRPCProvider>
      </body>
    </html>
  )
}
