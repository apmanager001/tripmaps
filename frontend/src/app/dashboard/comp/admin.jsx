"use client";
import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, Flag, Inbox, Users, Mail } from "lucide-react";
import { adminPanelApi } from "@/lib/api";
import AdminOverview from "./adminComp/AdminOverview";
import AdminReports from "./adminComp/AdminReports";
import AdminMessages from "./adminComp/AdminMessages";
import AdminUsers from "./adminComp/AdminUsers";
import AdminEmail from "./adminComp/AdminEmail";

const SECTIONS = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "reports", label: "Reports", icon: Flag, badge: (o) => o?.queue?.pendingReports },
  { id: "messages", label: "Messages", icon: Inbox, badge: (o) => o?.queue?.newMessages },
  { id: "users", label: "Users", icon: Users },
  { id: "email", label: "Email", icon: Mail },
];

/** Admin panel: one tab in the dashboard, split into sections (kept in ?section=). */
const Admin = () => {
  const router = useRouter();
  const params = useSearchParams();
  const section = SECTIONS.some((s) => s.id === params.get("section")) ? params.get("section") : "overview";

  const { data: overview } = useQuery({
    queryKey: ["adminOverview"],
    queryFn: async () => (await adminPanelApi.overview()).data,
    staleTime: 60 * 1000,
    refetchInterval: 2 * 60 * 1000,
  });

  const go = (id) => {
    const q = new URLSearchParams(params.toString());
    q.set("tab", "Admin");
    q.set("section", id);
    router.replace(`/dashboard?${q}`, { scroll: false });
  };

  return (
    <div>
      <nav className="flex gap-1 overflow-x-auto border-b border-base-300 px-3 md:px-4" aria-label="Admin sections">
        {SECTIONS.map(({ id, label, icon: Icon, badge }) => {
          const n = badge?.(overview) || 0;
          const active = section === id;
          return (
            <button
              key={id}
              onClick={() => go(id)}
              aria-current={active ? "page" : undefined}
              className={`relative flex items-center gap-2 px-3 py-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
                active ? "text-primary" : "text-base-content/60 hover:text-base-content"
              }`}
            >
              <Icon size={16} />
              {label}
              {n > 0 && <span className="badge badge-xs badge-warning font-semibold">{n > 99 ? "99+" : n}</span>}
              {active && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" />}
            </button>
          );
        })}
      </nav>

      <div className="p-4 md:p-6">
        {section === "overview" && <AdminOverview overview={overview} onGo={go} />}
        {section === "reports" && <AdminReports />}
        {section === "messages" && <AdminMessages />}
        {section === "users" && <AdminUsers />}
        {section === "email" && <AdminEmail />}
      </div>
    </div>
  );
};

export default Admin;
