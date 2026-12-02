"use client";
import React, { useState } from "react";
import Link from "next/link";
import { Bell, User, LogOut, Plus, ChevronDown } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { alertApi } from "@/lib/api";
import { useVerifyUser } from "@/components/utility/tanstack/verifyUser";
import { performLogout } from "@/lib/performLogout";
import { getDashboardTabs, dashboardHref } from "@/lib/navigation";

const formatAlertTime = (createdAt) => {
  if (!createdAt) return "";
  const date = new Date(createdAt);
  if (isNaN(date.getTime())) return "";
  const diffInHours = (Date.now() - date.getTime()) / (1000 * 60 * 60);
  if (diffInHours < 1) return "Just now";
  if (diffInHours < 24) return `${Math.floor(diffInHours)}h ago`;
  return `${Math.floor(diffInHours / 24)}d ago`;
};

function NotificationsMenu({ user, isAuthLoading }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const enabled = !isAuthLoading && !!user?._id && !!user?.role;

  const { data: alertCountData } = useQuery({
    queryKey: ["alertCount", user?._id],
    queryFn: () => alertApi.getAlertCount(user._id),
    enabled,
    refetchInterval: 30000,
    retry: false,
  });

  const { data: alertsData, isLoading: isAlertsLoading } = useQuery({
    queryKey: ["alerts", user?._id],
    queryFn: () => alertApi.getUserAlerts(user._id, 1, 10),
    enabled,
    retry: false,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["alertCount", user._id] });
    queryClient.invalidateQueries({ queryKey: ["alerts", user._id] });
    queryClient.invalidateQueries({ queryKey: ["alertsPage", user._id] }); // dashboard Alerts tab
  };

  const markAsRead = useMutation({
    mutationFn: (alertId) => alertApi.markAlertAsRead(alertId),
    onSuccess: invalidate,
    onError: (error) => console.error("Error marking alert as read:", error),
  });

  const markAllAsRead = useMutation({
    mutationFn: () => alertApi.markAllAlertsAsRead(user._id),
    onSuccess: invalidate,
    onError: (error) => console.error("Error marking all alerts as read:", error),
  });

  const unread = alertCountData?.data?.unreadCount || 0;
  const alerts = alertsData?.data?.alerts || [];

  return (
    <div className="dropdown dropdown-end">
      <div
        tabIndex={0}
        role="button"
        aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}
        className="btn btn-ghost btn-circle relative"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute top-1 right-1 bg-accent text-accent-content rounded-full min-w-4 h-4 px-1 flex items-center justify-center text-[10px] font-bold">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </div>
      <div
        tabIndex={0}
        className="dropdown-content z-50 mt-2 w-80 bg-base-100 rounded-box border border-base-300 shadow-xl"
      >
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h3 className="font-semibold">Notifications</h3>
          {unread > 0 && (
            <button
              onClick={() => markAllAsRead.mutate()}
              disabled={markAllAsRead.isPending}
              className="btn btn-xs btn-ghost text-primary"
            >
              Mark all read
            </button>
          )}
        </div>

        <div className="max-h-96 overflow-y-auto px-2 pb-2">
          {isAlertsLoading ? (
            <div className="flex justify-center py-6">
              <span className="loading loading-spinner loading-sm" />
            </div>
          ) : alerts.length > 0 ? (
            <ul className="space-y-1">
              {alerts.map((alert) => (
                <li key={alert._id}>
                  <button
                    type="button"
                    onClick={() => !alert.isRead && markAsRead.mutate(alert._id)}
                    className={`w-full text-left flex gap-3 p-3 rounded-lg transition-colors ${
                      alert.isRead ? "hover:bg-base-200" : "bg-primary/8 hover:bg-primary/12"
                    }`}
                  >
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                        alert.isRead ? "bg-transparent" : "bg-primary"
                      }`}
                    />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm">{alert.message}</span>
                      <span className="block text-xs text-base-content/60 mt-1">
                        {formatAlertTime(alert.createdAt)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-center py-8 text-base-content/60">
              <Bell size={28} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm">You&apos;re all caught up</p>
            </div>
          )}
        </div>

        {alerts.length > 0 && (
          <div className="border-t border-base-300 p-2">
            <button
              onClick={() => router.push(dashboardHref("Alerts"))}
              className="btn btn-sm btn-ghost w-full"
            >
              View all notifications
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function UserMenu({ user }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { clearUser } = useAuthStore();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const tabs = getDashboardTabs(user);
  const initial = (user.username || "?").charAt(0).toUpperCase();
  const avatarUrl =
    user?.profilePicture?.thumbnailUrl ||
    user?.profilePicture?.s3Url ||
    user?.profilePicture?.url;

  const closeDropdown = () => document.activeElement?.blur();

  return (
    <div className="dropdown dropdown-end">
      <div
        tabIndex={0}
        role="button"
        className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-base-200 transition-colors cursor-pointer"
        aria-label="Account menu"
      >
        <div className="avatar avatar-placeholder">
          <div className="w-8 rounded-full bg-primary text-primary-content">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" />
            ) : (
              <span className="text-sm font-semibold">{initial}</span>
            )}
          </div>
        </div>
        <span className="text-sm font-medium max-w-28 truncate">{user.username}</span>
        <ChevronDown size={14} className="text-base-content/60" />
      </div>
      <ul
        tabIndex={0}
        className="dropdown-content menu z-50 mt-2 w-60 p-2 bg-base-100 rounded-box border border-base-300 shadow-xl"
      >
        <li className="menu-title">Dashboard</li>
        {tabs.map(({ value, label, icon: Icon }) => (
          <li key={value}>
            <Link href={dashboardHref(value)} onClick={closeDropdown}>
              <Icon size={16} className="text-primary" />
              {label}
            </Link>
          </li>
        ))}
        <div className="divider my-1" />
        <li>
          <Link href={`/profile/${user.username}`} onClick={closeDropdown}>
            <User size={16} className="text-primary" />
            Public profile
          </Link>
        </li>
        <li>
          <button
            onClick={() =>
              performLogout({ clearUser, queryClient, router, setIsLoggingOut })
            }
            disabled={isLoggingOut}
            className="text-error"
          >
            {isLoggingOut ? (
              <span className="loading loading-spinner loading-xs" />
            ) : (
              <LogOut size={16} />
            )}
            Log out
          </button>
        </li>
      </ul>
    </div>
  );
}

const NavigationMenu = () => {
  const { user } = useAuthStore();
  const { isLoading: isAuthLoading } = useVerifyUser();

  if (isAuthLoading) {
    return <span className="loading loading-spinner loading-sm text-base-content/40" />;
  }

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/login" className="btn btn-ghost btn-sm">
          Log in
        </Link>
        <Link href="/register" className="btn btn-primary btn-sm">
          Get started
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Link href={dashboardHref("Create Map")} className="btn btn-primary btn-sm">
        <Plus size={16} />
        New map
      </Link>
      <NotificationsMenu user={user} isAuthLoading={isAuthLoading} />
      <UserMenu user={user} />
    </div>
  );
};

export default NavigationMenu;
