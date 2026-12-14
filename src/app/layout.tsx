import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CartProvider } from "@/components/cart/cart-provider";
import { getSiteProfile } from "@/lib/site-content";
export const metadata:Metadata={title:{default:"Mobolaji Threads | Modern African Elegance",template:"%s | Mobolaji Threads"},description:"Discover considered menswear and bespoke tailoring at Mobolaji Threads, Ikotun, Lagos."};
export const dynamic="force-dynamic";
export default async function RootLayout({children}:{children:React.ReactNode}){const profile=await getSiteProfile();return <html lang="en"><body><CartProvider><SiteHeader announcement={profile.announcement}/><main>{children}</main><SiteFooter/></CartProvider></body></html>}
