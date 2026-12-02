"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { Bell, BellOff, CheckCheck, Heart, MessageCircle, UserPlus, Trash2, ArrowRight } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { alertApi } from "@/lib/api";

const PAGE_SIZE = 20;

const TYPES = {
  follow: { icon: UserPlus, label: "New follower", tone: "bg-info/15 text-info" },
  comment: { icon: MessageCircle, label: "Comment", tone: "bg-primary/15 text-primary" },
  like: { icon: Heart, label: "Like", tone: "bg-accent/15 text-accent" },
  map_like: { icon: Heart, label: "Map liked", tone: "bg-accent/15 text-accent" },
  poi_like: { icon: Heart, label: "Place liked", tone: "bg-accent/15 text-accent" },
};

function timeAgo(d) {
  const t = new Date(d).getTime();
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function groupLabel(d) {
  const date = new Date(d);
  const today = new Date();
  const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOf(today) - startOf(date)) / 86400000);
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return "This week";
  if (diffDays < 30) return "This month";
  return "Earlier";
}

/** Where an alert should take you. */
function hrefFor(alert) {
  const id = alert.targetId?._id || alert.targetId;
  if (alert.targetType === "map" && id) return `/maps/${id}`;
  if (alert.targetType === "poi" && id) return `/point_of_interest/${id}`;
  if (alert.type === "follow" && alert.triggeredBy?.username) return `/profile/${alert.triggeredBy.username}`;
  return null;
}

function Avatar({ user, type }) {
  const meta = TYPES[type] || { icon: Bell, tone: "bg-base-200 text-base-content/70" };
  const Icon = meta.icon;
  const pic = user?.profilePicture?.thumbnailUrl || user?.profilePicture?.s3Url || user?.profilePicture?.url;
  const initial = (user?.username || "?").charAt(0).toUpperCase();
  return (
    <div className="relative shrink-0">
      <div className="w-11 h-11 rounded-full bg-base-200 overflow-hidden flex items-center justify-center font-semibold text-base-content/70">
        {pic ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pic} alt="" className="w-full h-full object-cover" />
        ) : (
          initial
        )}
      </div>
      <span className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full ring-2 ring-base-100 flex items-center justify-center ${meta.tone}`}>
        <Icon size={12} className={type?.includes("like") ? "fill-current" : ""} />
      </span>
    </div>
  );
}

const Alert = () => {
  const { user } = useAuthStore();
  const userId = user?._id;
  const qc = useQueryClient();
  const [filter, setFilter] = useState("all"); // all | unread

  const { data: countData } = useQuery({
    queryKey: ["alertCount", userId],
    queryFn: () => alertApi.getAlertCount(userId),
    enabled: !!userId,
    refetchInterval: 30000,
    retry: false,
  });
  const unread = countData?.data?.unreadCount || 0;

  const { data, isLoading, isError, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ["alertsPage", userId, filter],
    queryFn: ({ pageParam }) => alertApi.getUserAlerts(userId, pageParam, PAGE_SIZE, filter === "unread"),
    initialPageParam: 1,
    getNextPageParam: (last) => {
      const p = last?.data?.pagination;
      return p && p.current < p.total ? p.current + 1 : undefined;
    },
    enabled: !!userId,
    retry: false,
  });

  const alerts = useMemo(() => (data?.pages || []).flatMap((p) => p?.data?.alerts || []), [data]);
  const groups = useMemo(() => {
    const out = [];
    for (const a of alerts) {
      const label = groupLabel(a.createdAt);
      const last = out[out.length - 1];
      if (last?.label === label) last.items.push(a);
      else out.push({ label, items: [a] });
    }
    return out;
  }, [alerts]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["alertCount", userId] });
    qc.invalidateQueries({ queryKey: ["alerts", userId] }); // header bell menu
    qc.invalidateQueries({ queryKey: ["alertsPage", userId] });
  };

  const markRead = useMutation({ mutationFn: (id) => alertApi.markAlertAsRead(id), onSuccess: refresh });
  const markAll = useMutation({
    mutationFn: () => alertApi.markAllAlertsAsRead(userId),
    onSuccess: () => {
      toast.success("All caught up");
      refresh();
    },
    onError: () => toast.error("Couldn't mark notifications as read"),
  });
  const remove = useMutation({
    mutationFn: (id) => alertApi.deleteAlert(id),
    onSuccess: refresh,
    onError: () => toast.error("Couldn't delete notification"),
  });

  return (
    <div className="p-4 md:p-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div role="tablist" className="tabs tabs-box tabs-sm">
          <button role="tab" aria-selected={filter === "all"} className={`tab ${filter === "all" ? "tab-active" : ""}`} onClick={() => setFilter("all")}>
            All
          </button>
          <button role="tab" aria-selected={filter === "unread"} className={`tab gap-1.5 ${filter === "unread" ? "tab-active" : ""}`} onClick={() => setFilter("unread")}>
            Unread
            {unread > 0 && <span className="badge badge-xs badge-primary">{unread > 99 ? "99+" : unread}</span>}
          </button>
        </div>
        <button
          onClick={() => markAll.mutate()}
          disabled={!unread || markAll.isPending}
          className="btn btn-sm btn-ghost gap-1.5 ml-auto"
        >
          {markAll.isPending ? <span className="loading loading-spinner loading-xs" /> : <CheckCheck size={15} />}
          Mark all as read
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex gap-3 items-center p-3">
              <div className="skeleton w-11 h-11 rounded-full shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-3.5 w-3/4" />
                <div className="skeleton h-3 w-1/4" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div role="alert" className="alert alert-error alert-soft">Couldn&apos;t load notifications. Try again in a moment.</div>
      ) : alerts.length === 0 ? (
        <div className="text-center py-16">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            {filter === "unread" ? <CheckCheck size={24} /> : <BellOff size={24} />}
          </div>
          <p className="font-semibold">{filter === "unread" ? "You're all caught up" : "No notifications yet"}</p>
          <p className="text-sm text-base-content/60 mt-1 max-w-sm mx-auto">
            {filter === "unread"
              ? "New likes, comments and followers will show up here."
              : "When people like or comment on your maps, or follow you, you'll see it here."}
          </p>
          {filter === "all" && (
            <Link href="/maps" className="btn btn-sm btn-ghost text-primary mt-4">
              Explore maps <ArrowRight size={14} />
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.label}>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-base-content/50 mb-2 px-1">{g.label}</h3>
              <ul className="surface divide-y divide-base-300 overflow-hidden">
                {g.items.map((alert) => {
                  const href = hrefFor(alert);
                  const meta = TYPES[alert.type];
                  const onOpen = () => !alert.isRead && markRead.mutate(alert._id);
                  const body = (
                    <>
                      <Avatar user={alert.triggeredBy} type={alert.type} />
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm leading-snug ${alert.isRead ? "text-base-content/70" : "font-medium"}`}>
                          {alert.message}
                        </p>
                        <p className="text-xs text-base-content/50 mt-1">
                          {meta?.label && <>{meta.label} · </>}
                          {timeAgo(alert.createdAt)}
                        </p>
                      </div>
                    </>
                  );
                  return (
                    <li key={alert._id} className={`group relative flex items-center gap-2 pr-2 transition-colors ${alert.isRead ? "" : "bg-primary/5"}`}>
                      {!alert.isRead && <span className="absolute left-0 inset-y-0 w-1 bg-primary" aria-hidden />}
                      {href ? (
                        <Link href={href} onClick={onOpen} className="flex-1 min-w-0 flex items-center gap-3 p-3 pl-4 hover:bg-base-200/60 transition-colors">
                          {body}
                        </Link>
                      ) : (
                        <button type="button" onClick={onOpen} className="flex-1 min-w-0 flex items-center gap-3 p-3 pl-4 text-left hover:bg-base-200/60 transition-colors">
                          {body}
                        </button>
                      )}
                      <div className="flex items-center gap-1 shrink-0">
                        {!alert.isRead && (
                          <button
                            onClick={() => markRead.mutate(alert._id)}
                            className="btn btn-ghost btn-xs btn-square md:opacity-0 group-hover:opacity-100 focus:opacity-100"
                            title="Mark as read"
                            aria-label="Mark as read"
                          >
                            <CheckCheck size={14} />
                          </button>
                        )}
                        <button
                          onClick={() => remove.mutate(alert._id)}
                          className="btn btn-ghost btn-xs btn-square text-base-content/50 hover:text-error md:opacity-0 group-hover:opacity-100 focus:opacity-100"
                          title="Delete"
                          aria-label="Delete notification"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          {hasNextPage && (
            <div className="text-center">
              <button onClick={() => fetchNextPage()} disabled={isFetchingNextPage} className="btn btn-sm btn-ghost border border-base-300">
                {isFetchingNextPage ? <span className="loading loading-spinner loading-xs" /> : "Load older notifications"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Alert;
