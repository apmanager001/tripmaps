"use client";
import React, { useState } from "react";
import Link from "next/link";
import {
  House,
  Compass,
  Bell,
  Menu,
  X,
  User,
  LogOut,
  Plus,
  LogIn,
  BookOpen,
  Info,
  Shield,
  FileText,
  Mail,
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useVerifyUser } from "../utility/tanstack/verifyUser";
import { performLogout } from "@/lib/performLogout";
import { getDashboardTabs, dashboardHref } from "@/lib/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import { Logo } from "./header";

const infoLinks = [
  { name: "User Guide", href: "/guide", icon: BookOpen },
  { name: "About", href: "/about", icon: Info },
  { name: "Contact", href: "/contact", icon: Mail },
  { name: "Privacy", href: "/privacy", icon: Shield },
  { name: "Terms", href: "/terms", icon: FileText },
];

const MobileFooter = () => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { isLoading: isAuthLoading } = useVerifyUser();
  const { user, clearUser } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const currentTab = pathname === "/dashboard" ? searchParams.get("tab") : null;

  const close = () => setDrawerOpen(false);

  const dockItem = (active) =>
    `${active ? "dock-active text-primary" : "text-base-content/70"}`;

  const handleLogout = async () => {
    await performLogout({ clearUser, queryClient, router, setIsLoggingOut });
    close();
  };

  return (
    <div className="md:hidden">
      <div className="drawer drawer-end">
        <input
          id="mobile-drawer"
          type="checkbox"
          className="drawer-toggle"
          checked={drawerOpen}
          onChange={(e) => setDrawerOpen(e.target.checked)}
        />
        <div className="drawer-content">
          <nav
            className="dock dock-md z-40 bg-base-100/95 backdrop-blur-md border-t border-base-300"
            aria-label="Mobile"
          >
            <Link href="/" className={dockItem(pathname === "/")}>
              <House size={20} />
              <span className="dock-label">Home</span>
            </Link>
            <Link href="/maps" className={dockItem(pathname?.startsWith("/maps"))}>
              <Compass size={20} />
              <span className="dock-label">Explore</span>
            </Link>

            {user ? (
              <Link
                href={dashboardHref("Create Map")}
                aria-label="Create map"
                className="!flex-none"
              >
                <span className="w-12 h-12 -mt-5 rounded-2xl bg-primary text-primary-content shadow-lg shadow-primary/30 flex items-center justify-center">
                  <Plus size={24} />
                </span>
              </Link>
            ) : (
              <Link href="/login" className={dockItem(pathname === "/login")}>
                <LogIn size={20} />
                <span className="dock-label">Log in</span>
              </Link>
            )}

            {user && (
              <Link
                href={dashboardHref("Alerts")}
                className={dockItem(currentTab === "Alerts")}
              >
                <Bell size={20} />
                <span className="dock-label">Alerts</span>
              </Link>
            )}

            <button
              onClick={() => setDrawerOpen(true)}
              className={dockItem(drawerOpen)}
              aria-label="Open menu"
            >
              <Menu size={20} />
              <span className="dock-label">Menu</span>
            </button>
          </nav>
        </div>

        <div className="drawer-side z-50">
          <label
            htmlFor="mobile-drawer"
            aria-label="Close menu"
            className="drawer-overlay"
          />
          <div className="w-72 min-h-full bg-base-100 flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-base-300">
              <Logo />
              <button
                className="btn btn-ghost btn-sm btn-circle"
                onClick={close}
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {isAuthLoading ? (
                <div className="flex justify-center py-6">
                  <span className="loading loading-spinner loading-sm" />
                </div>
              ) : user ? (
                <>
                  <Link
                    href={`/profile/${user.username}`}
                    onClick={close}
                    className="flex items-center gap-3 p-3 m-1 rounded-xl bg-base-200"
                  >
                    <div className="avatar avatar-placeholder">
                      <div className="w-10 rounded-full bg-primary text-primary-content">
                        <span className="font-semibold">
                          {(user.username || "?").charAt(0).toUpperCase()}
                        </span>
                      </div>
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{user.username}</p>
                      <p className="text-xs text-base-content/60">View public profile</p>
                    </div>
                  </Link>
                  <ul className="menu w-full">
                    <li className="menu-title">Dashboard</li>
                    {getDashboardTabs(user).map(({ value, label, icon: Icon }) => (
                      <li key={value}>
                        <Link
                          href={dashboardHref(value)}
                          onClick={close}
                          className={currentTab === value ? "menu-active" : ""}
                        >
                          <Icon size={18} />
                          {label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2 p-2">
                  <Link href="/login" className="btn btn-ghost border border-base-300" onClick={close}>
                    Log in
                  </Link>
                  <Link href="/register" className="btn btn-primary" onClick={close}>
                    Sign up
                  </Link>
                </div>
              )}

              <ul className="menu w-full">
                <li className="menu-title">My Trip Maps</li>
                {infoLinks.map(({ name, href, icon: Icon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={close}
                      className={pathname === href ? "menu-active" : ""}
                    >
                      <Icon size={18} />
                      {name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-3 border-t border-base-300 space-y-1">
              <ThemeToggle showLabel className="w-full" />
              {user && (
                <button
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="btn btn-ghost w-full justify-start gap-2 text-error"
                >
                  {isLoggingOut ? (
                    <span className="loading loading-spinner loading-xs" />
                  ) : (
                    <LogOut size={18} />
                  )}
                  Log out
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MobileFooter;
