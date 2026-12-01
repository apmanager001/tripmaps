import {
  LayoutDashboard,
  MapPinPlus,
  Search,
  Bell,
  Settings,
  Shield,
  Compass,
  BookOpen,
  Info,
  BookmarkCheck,
  Sparkles,
} from "lucide-react";

/**
 * Dashboard tabs. `value` must match the tab names handled in
 * app/dashboard/comp/dashboard.jsx (they are also the ?tab= URL values).
 */
export function getDashboardTabs(user) {
  return [
    { value: "My Profile", label: "My Maps", icon: LayoutDashboard },
    { value: "Create Map", label: "Create Map", icon: MapPinPlus },
    { value: "Wishlist", label: "Wishlist", icon: BookmarkCheck },
    { value: "Year in Review", label: "Year in Review", icon: Sparkles },
    { value: "Search", label: "Search", icon: Search },
    { value: "Alerts", label: "Alerts", icon: Bell },
    { value: "Settings", label: "Settings", icon: Settings },
    ...(user?.role === "admin"
      ? [{ value: "Admin", label: "Admin", icon: Shield }]
      : []),
  ];
}

export const dashboardHref = (tab) =>
  `/dashboard?tab=${encodeURIComponent(tab)}`;

/** Primary site navigation shown in the header. */
export const primaryLinks = [
  { href: "/maps", label: "Explore", icon: Compass },
  { href: "/guide", label: "Guide", icon: BookOpen },
  { href: "/about", label: "About", icon: Info },
];
