import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CartProvider } from "@/components/cart/cart-provider";
export const metadata:Metadata={title:{default:"Mobolaji Threads | Modern African Elegance",template:"%s | Mobolaji Threads"},description:"Discover considered menswear and bespoke tailoring at Mobolaji Threads, Ikotun, Lagos."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><CartProvider><SiteHeader/><main>{children}</main><SiteFooter/></CartProvider></body></html>}
