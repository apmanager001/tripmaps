"use client";
import React, { useState, useEffect, useRef } from "react";
import {
  Users,
  User,
  MapPinned,
  Settings,
  Search as Searched,
  ArrowLeftToLine,
  ArrowRightToLine,
  LogOut,
  LocateFixed,
  Shield,
  Bell,
} from "lucide-react";
import UploadWizard from "@/app/newPOIUPLOAD/comp/uploadWizard";
import MyMaps from "./mymap";
import AddMaps from "./addMap";
import AddPOI from "./addPOI";
import Alert from "./alerts";
import Wishlist from "./wishlist";
import YearInReview from "./yearInReview";
import Search from "./search";
import SettingsPage from "./settings";
import Admin from "./admin";
import { useAuthStore } from "@/store/useAuthStore";
import { authApi } from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { useRouter, useSearchParams } from "next/navigation";
import AddMapPOIS from "./addMapPOIS";
import LimitAlert from "./comps/limitAlert";
import { performLogout } from "@/lib/performLogout";
import { getDashboardTabs } from "@/lib/navigation";
import { track } from "@/lib/analytics";

const Dashboard = () => {
  const [activeTab, setActiveTab] = useState("My Profile");
  const [collapsed, setCollapsed] = useState(false);
  const [showLabels, setShowLabels] = useState();
  const { user, setUser, clearUser } = useAuthStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  // Verify user authentication on mount
  const { isLoading: isVerifying } = useQuery({
    queryKey: ["verifyUser"],
    queryFn: async () => {
      try {
        const response = await authApi.verifyUser();
        if (response.success) {
          setUser(response.user);
          return response.user;
        }
        throw new Error("Verification failed");
      } catch (error) {
        clearUser();
        throw error;
      }
    },
    enabled: true, // Always verify on mount
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // New Google sign-ups land here with ?welcome=1 (set by the backend): count them, then clean the URL
  useEffect(() => {
    if (searchParams.get("welcome") === "1") {
      track("signup", { method: "google" });
      const url = new URL(window.location.href);
      url.searchParams.delete("welcome");
      window.history.replaceState({}, "", url);
    }
  }, [searchParams]);

  // Read activeTab from URL parameters
  useEffect(() => {
    const tabFromUrl = searchParams.get("tab");
    if (tabFromUrl && tabs.some((tab) => tab.name === tabFromUrl)) {
      setActiveTab(tabFromUrl);
    }
  }, [searchParams]);

  const [loggingOut, setLoggingOut] = useState(false);
  // short-lived guard to prevent the "please log in" toast immediately after a logout
  const justLoggedOutRef = useRef(false);

  // Check authentication on component mount and when user changes
  // Only show the "please log in" toast after the verifyUser query has settled
  useEffect(() => {
    // If we're in the middle of logging out, or we just logged out, don't show the "please log in" toast
    if (loggingOut || justLoggedOutRef.current) return;

    // Do not show the toast while the verification request is still running
    // isVerifying corresponds to the query's isLoading; we also avoid firing
    // while the query is fetching or not yet fetched to prevent races.
    if (!user && !isVerifying) {
      // verifyUser finished and there's no user -> prompt login
      toast.error("Please log in to access the dashboard");
      router.push("/login");
    }
  }, [user, isVerifying, router, loggingOut]);

  // Handle sidebar labels visibility
  useEffect(() => {
    if (!collapsed) {
      const timeout = setTimeout(() => setShowLabels(true), 300); // match transition duration
      return () => clearTimeout(timeout);
    } else {
      setShowLabels(false);
    }
  }, [collapsed]);

  // Auto-collapse on small screens (Tailwind 'lg' breakpoint is 1024px)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 1023px)");
    const apply = (e) => {
      // when viewport is less than lg, force collapsed true
      if (e.matches) {
        setCollapsed(true);
      } else {
        // when viewport becomes large again, keep collapsed false to show labels
        setCollapsed(false);
      }
    };

    // apply initially
    apply(mq);

    // modern browsers support addEventListener
    if (mq.addEventListener) {
      mq.addEventListener("change", apply);
    } else if (mq.addListener) {
      mq.addListener(apply);
    }

    return () => {
      if (mq.removeEventListener) {
        mq.removeEventListener("change", apply);
      } else if (mq.removeListener) {
        mq.removeListener(apply);
      }
    };
  }, []);

  const handleLogout = async () => {
    if (loggingOut) return;
    // mark that we just logged out so other effects don't react to the cleared user
    justLoggedOutRef.current = true;
    await performLogout({
      clearUser,
      queryClient,
      router,
      setIsLoggingOut: setLoggingOut,
    });
    // reset the guard after a short delay so normal behaviour resumes
    setTimeout(() => {
      justLoggedOutRef.current = false;
    }, 1500);
  };

  const handleTabClick = (tabName) => {
    setActiveTab(tabName);
    // Update URL without page reload
    const url = new URL(window.location);
    url.searchParams.set("tab", tabName);
    window.history.pushState({}, "", url);
  };

  const tabs = getDashboardTabs(user).map((t) => ({
    name: t.value,
    label: t.label,
    icon: <t.icon size={20} />,
  }));
  const activeLabel = tabs.find((t) => t.name === activeTab)?.label || activeTab;

  const renderContent = () => {
    switch (activeTab) {
      case "My Profile":
        return <MyMaps />;
      case "Create Map":
        return <UploadWizard />;
      case "Alerts":
        return <Alert />;
      case "Wishlist":
        return <Wishlist />;
      case "Year in Review":
        return <YearInReview />;
      // case "POIs":
      //   return <AddPOI />;
      // case "Add Map":
      //   return <AddMaps />;
      case "Search":
        return <Search />;
      case "Settings":
        return <SettingsPage />;
      case "Admin":
        return <Admin />;
      default:
        return null;
    }
  };

  // Show loading while checking authentication or verifying user
  if (!user || isVerifying) {
    return (
      <div className="flex w-full min-h-screen items-center justify-center">
        <div className="loading loading-spinner loading-lg text-primary"></div>
      </div>
    );
  }

  return (
    <div className="flex w-full min-h-screen bg-base-200">
      {/* Sidebar (desktop) */}
      <aside
        className={`hidden md:flex flex-col shrink-0 sticky top-16 h-[calc(100vh-4rem)] bg-base-100 border-r border-base-300 py-4 transition-[width] duration-300 ${
          collapsed ? "w-[4.5rem]" : "w-56"
        }`}
      >
        <nav className="flex flex-col gap-1 px-3 flex-1" aria-label="Dashboard">
          {tabs.map((tab) => {
            const active = activeTab === tab.name;
            return (
              <button
                key={tab.name}
                onClick={() => handleTabClick(tab.name)}
                title={collapsed ? tab.label : undefined}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 h-11 px-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-base-content/70 hover:bg-base-200 hover:text-base-content"
                }`}
              >
                <span className="shrink-0">{tab.icon}</span>
                {!collapsed && showLabels && <span className="truncate">{tab.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="px-3 pt-3 border-t border-base-300 flex flex-col gap-1">
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            title="Log out"
            className="flex items-center gap-3 h-11 px-3 rounded-xl text-sm font-medium text-error hover:bg-error/10 transition-colors cursor-pointer disabled:opacity-50"
          >
            {loggingOut ? (
              <span className="loading loading-spinner loading-xs" />
            ) : (
              <LogOut size={20} className="shrink-0" />
            )}
            {!collapsed && showLabels && <span>Log out</span>}
          </button>
          <button
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex items-center gap-3 h-11 px-3 rounded-xl text-sm text-base-content/60 hover:bg-base-200 transition-colors cursor-pointer"
          >
            {collapsed ? <ArrowRightToLine size={20} /> : <ArrowLeftToLine size={20} />}
            {!collapsed && showLabels && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 min-w-0">
        <LimitAlert />
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 md:py-10">
          <div className="mb-6">
            <p className="eyebrow mb-1">Dashboard</p>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{activeLabel}</h1>
          </div>

          {/* Mobile tab bar */}
          <div className="md:hidden -mx-4 px-4 mb-6 overflow-x-auto">
            <div className="flex gap-2 w-max">
              {tabs.map((tab) => (
                <button
                  key={tab.name}
                  onClick={() => handleTabClick(tab.name)}
                  className={`btn btn-sm rounded-full ${
                    activeTab === tab.name ? "btn-primary" : "btn-ghost border border-base-300 bg-base-100"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-base-100 rounded-2xl border border-base-300 shadow-sm">
            {renderContent()}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
