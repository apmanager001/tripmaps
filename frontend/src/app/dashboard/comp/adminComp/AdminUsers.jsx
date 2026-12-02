"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { Search, BadgeCheck, ShieldAlert } from "lucide-react";
import { adminPanelApi } from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";

const ROLES = ["member", "moderator", "admin"];

export default function AdminUsers() {
  const qc = useQueryClient();
  const me = useAuthStore((s) => s.user);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [role, setRole] = useState("");
  const [verified, setVerified] = useState("");
  const [page, setPage] = useState(1);
  const [pendingRole, setPendingRole] = useState(null); // { user, role }

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["adminUsers", debounced, role, verified, page],
    queryFn: () => adminPanelApi.users({ page, search: debounced, role, verified }),
    placeholderData: keepPreviousData,
  });
  const users = data?.data || [];
  const pg = data?.pagination || {};

  const changeRole = useMutation({
    mutationFn: ({ id, r }) => adminPanelApi.setUserRole(id, r),
    onSuccess: (_d, { r }) => {
      toast.success(`Role changed to ${r}`);
      setPendingRole(null);
      qc.invalidateQueries({ queryKey: ["adminUsers"] });
      qc.invalidateQueries({ queryKey: ["adminOverview"] });
    },
    onError: (e) => {
      toast.error(e.message || "Couldn't change role");
      setPendingRole(null);
    },
  });

  return (
    <div>
      <div className="flex flex-col md:flex-row gap-2 mb-5">
        <label className="input flex-1">
          <Search size={16} className="opacity-50" />
          <input
            type="search"
            placeholder="Search by username or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search users"
          />
          {isFetching && <span className="loading loading-spinner loading-xs" />}
        </label>
        <select className="select md:w-40" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} aria-label="Filter by role">
          <option value="">All roles</option>
          {ROLES.map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}s</option>)}
        </select>
        <select className="select md:w-40" value={verified} onChange={(e) => { setVerified(e.target.value); setPage(1); }} aria-label="Filter by email verification">
          <option value="">Any status</option>
          <option value="true">Verified</option>
          <option value="false">Unverified</option>
        </select>
      </div>

      <div className="surface overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>User</th>
              <th className="hidden md:table-cell">Email</th>
              <th className="hidden sm:table-cell">Joined</th>
              <th>Role</th>
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? [0, 1, 2, 3, 4].map((i) => (
                  <tr key={i}><td colSpan={4}><div className="skeleton h-8" /></td></tr>
                ))
              : users.length === 0
              ? (
                <tr><td colSpan={4} className="text-center py-10 text-base-content/60">No users match these filters.</td></tr>
              )
              : users.map((u) => {
                  const isMe = u._id === me?._id;
                  return (
                    <tr key={u._id} className="hover:bg-base-200/50">
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="avatar avatar-placeholder">
                            <div className="w-8 rounded-full bg-base-200 text-base-content/70">
                              <span className="text-xs font-semibold">{(u.username || "?")[0].toUpperCase()}</span>
                            </div>
                          </div>
                          <div className="min-w-0">
                            <Link href={`/profile/${u.username}`} className="font-medium hover:text-primary flex items-center gap-1">
                              {u.username}
                              {u.emailVerified && <BadgeCheck size={14} className="text-success" aria-label="Verified" />}
                              {isMe && <span className="badge badge-xs badge-ghost">you</span>}
                            </Link>
                            <span className="md:hidden block text-xs text-base-content/60 truncate max-w-48">{u.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="hidden md:table-cell text-sm text-base-content/70">{u.email}</td>
                      <td className="hidden sm:table-cell text-sm text-base-content/70 whitespace-nowrap">
                        {(() => {
                          const d = new Date(u.createdAt || u.createdDate);
                          return isNaN(d.getTime()) ? "—" : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
                        })()}
                      </td>
                      <td>
                        <select
                          className={`select select-sm w-32 ${u.role === "admin" ? "text-accent font-medium" : ""}`}
                          value={u.role || "member"}
                          disabled={isMe || changeRole.isPending}
                          title={isMe ? "You can't change your own role" : "Change role"}
                          onChange={(e) => setPendingRole({ user: u, role: e.target.value })}
                          aria-label={`Role for ${u.username}`}
                        >
                          {ROLES.map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)}
                        </select>
                      </td>
                    </tr>
                  );
                })}
          </tbody>
        </table>
      </div>

      {pg.totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between text-sm">
          <span className="text-base-content/60">{pg.totalUsers} users</span>
          <div className="join">
            <button className="join-item btn btn-sm" disabled={!pg.hasPrevPage} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <span className="join-item btn btn-sm pointer-events-none">{pg.currentPage} / {pg.totalPages}</span>
            <button className="join-item btn btn-sm" disabled={!pg.hasNextPage} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      )}

      {pendingRole && (
        <div className="modal modal-open" role="dialog" aria-modal="true">
          <div className="modal-box">
            <h3 className="font-semibold text-lg flex items-center gap-2">
              {pendingRole.role === "admin" && <ShieldAlert size={20} className="text-warning" />}
              Make {pendingRole.user.username} {pendingRole.role === "admin" ? "an" : "a"} {pendingRole.role}?
            </h3>
            {pendingRole.role === "admin" && (
              <p className="text-sm text-base-content/70 mt-2">
                Admins can remove photos, read contact messages, email every user and change anyone&apos;s role.
              </p>
            )}
            <div className="modal-action">
              <button className="btn btn-ghost" onClick={() => setPendingRole(null)}>Cancel</button>
              <button
                className={`btn ${pendingRole.role === "admin" ? "btn-warning" : "btn-primary"}`}
                disabled={changeRole.isPending}
                onClick={() => changeRole.mutate({ id: pendingRole.user._id, r: pendingRole.role })}
              >
                {changeRole.isPending && <span className="loading loading-spinner loading-sm" />}
                Change role
              </button>
            </div>
          </div>
          <button className="modal-backdrop" onClick={() => setPendingRole(null)} aria-label="Close" />
        </div>
      )}
    </div>
  );
}
