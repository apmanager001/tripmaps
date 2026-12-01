"use client";
import { usePathname } from "next/navigation";

/** Hides site chrome (header, footer, global modals) on chromeless routes like /embed/*. */
export default function SiteChrome({ children }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/embed")) return null;
  return children;
}
