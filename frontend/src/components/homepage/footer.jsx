import React, { Suspense } from "react";
import { Mail, Twitter } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import MobileFooter from "./mobileFooter";

const columns = [
  {
    title: "Explore",
    links: [
      { href: "/maps", label: "Browse maps" },
      { href: "/#popular-locations", label: "Popular places" },
      { href: "/#top-users", label: "Top travelers" },
    ],
  },
  {
    title: "Create",
    links: [
      { href: "/dashboard?tab=Create%20Map", label: "New map" },
      { href: "/guide/gettingStarted", label: "Getting started" },
      { href: "/guide/photoUpload", label: "Photo uploads" },
      { href: "/guide/sharingMaps", label: "Sharing maps" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

const Footer = () => {
  return (
    <>
      <footer className="hidden md:block bg-base-200 border-t border-base-300">
        <div className="max-w-7xl mx-auto px-6 py-14 grid grid-cols-5 gap-10">
          <div className="col-span-2 space-y-4 max-w-sm">
            <Link href="/" className="flex items-center gap-2.5">
              <Image src="/tripmap.webp" alt="" width={40} height={40} className="w-9 h-9" />
              <span className="text-lg font-bold tracking-tight">
                My Trip <span className="text-primary">Maps</span>
              </span>
            </Link>
            <p className="text-sm text-base-content/70 leading-relaxed">
              Turn your travel photos into maps you can relive, share with the
              people you love, and use to inspire your next trip.
            </p>
            <div className="flex gap-2">
              <a
                href="https://x.com/boringsquirrels"
                className="btn btn-circle btn-sm btn-ghost border border-base-300"
                aria-label="My Trip Maps on X"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Twitter className="w-4 h-4" />
              </a>
              <a
                href="mailto:contact@mytripmaps.com"
                className="btn btn-circle btn-sm btn-ghost border border-base-300"
                aria-label="Email us"
              >
                <Mail className="w-4 h-4" />
              </a>
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h4 className="text-sm font-semibold mb-4">{col.title}</h4>
              <ul className="space-y-2.5 text-sm">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="text-base-content/70 hover:text-primary transition-colors"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-base-300">
          <div className="max-w-7xl mx-auto px-6 py-5 flex justify-between items-center text-sm text-base-content/60">
            <p>© {new Date().getFullYear()} My Trip Maps</p>
            <p>Made for travelers, one pin at a time.</p>
          </div>
        </div>
      </footer>
      <Suspense fallback={null}>
        <MobileFooter />
      </Suspense>
    </>
  );
};

export default Footer;
