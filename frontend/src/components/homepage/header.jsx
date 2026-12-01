"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import NavigationMenu from "./headerMenu";
import ThemeToggle from "@/components/ThemeToggle";
import { primaryLinks } from "@/lib/navigation";

export function Logo({ compact = false }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 group" aria-label="My Trip Maps home">
      <Image
        src="/tripmap.webp"
        alt=""
        width={40}
        height={40}
        className="w-9 h-9 object-contain transition-transform group-hover:-rotate-6"
        priority
      />
      {!compact && (
        <span className="text-lg font-bold tracking-tight">
          My Trip <span className="text-primary">Maps</span>
        </span>
      )}
    </Link>
  );
}

const Header = () => {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 bg-base-100/85 backdrop-blur-md border-b border-base-300">
      <div className="max-w-7xl mx-auto h-16 px-4 md:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Logo />
          <nav className="hidden md:flex items-center gap-1" aria-label="Main">
            {primaryLinks.map(({ href, label }) => {
              const active = pathname === href || pathname?.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? "text-primary bg-primary/10"
                      : "text-base-content/70 hover:text-base-content hover:bg-base-200"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-1 md:gap-2">
          <ThemeToggle className="btn-sm md:btn-md" />
          <div className="hidden md:flex">
            <NavigationMenu />
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
