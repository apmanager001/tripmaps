"use client";
import Link from "next/link";
import { Home, Map, ArrowLeft, User, Compass } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";

export default function NotFound() {
  const { user } = useAuthStore();

  const links = [
    { href: "/", label: "Home", icon: Home },
    { href: "/maps", label: "Explore Maps", icon: Map },
    ...(user && user._id
      ? [
          { href: "/dashboard", label: "Dashboard", icon: Compass },
          {
            href: `/profile/${user.username || user._id}`,
            label: "My Profile",
            icon: User,
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-[80vh] bg-base-200 bg-topo flex items-center justify-center p-4">
      <div className="max-w-md w-full text-center">
        <div className="mb-8">
          <div className="w-24 h-24 bg-gradient-to-br from-primary to-accent rounded-3xl rotate-6 flex items-center justify-center mx-auto mb-6 shadow-lg">
            <Compass size={44} className="text-primary-content -rotate-6" />
          </div>
          <p className="eyebrow mb-2">Error 404</p>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3">
            You&apos;ve wandered off the map
          </h1>
          <p className="text-base-content/70 leading-relaxed">
            The page you&apos;re looking for doesn&apos;t exist or has been
            moved.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="surface flex items-center justify-center gap-2 p-3 hover:border-primary/50 hover:shadow-md transition-all"
            >
              <Icon size={18} className="text-primary" />
              <span className="font-medium">{label}</span>
            </Link>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={() => window.history.back()}
            className="btn btn-ghost border border-base-300"
          >
            <ArrowLeft size={18} />
            Go back
          </button>
          <Link href="/" className="btn btn-primary">
            <Home size={18} />
            Go home
          </Link>
        </div>

        <p className="mt-10 text-sm text-base-content/60">
          Think this is a mistake?{" "}
          <a href="mailto:contact@mytripmaps.com" className="link link-primary">
            Contact support
          </a>
        </p>
      </div>
    </div>
  );
}
