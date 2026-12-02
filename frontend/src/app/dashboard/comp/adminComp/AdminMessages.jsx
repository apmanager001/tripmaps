"use client";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { Inbox, Reply, Check, Trash2, ArrowLeft, Clock } from "lucide-react";
import { adminPanelApi } from "@/lib/api";

const FILTERS = [
  { id: "new", label: "New" },
  { id: "in-progress", label: "In progress" },
  { id: "resolved", label: "Resolved" },
  { id: "", label: "All" },
];
const STATUS_BADGE = { new: "badge-info", "in-progress": "badge-warning", resolved: "badge-success", closed: "badge-ghost" };

const when = (d) =>
  new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function AdminMessages() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("new");
  const [selectedId, setSelectedId] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ["adminContacts", status],
    queryFn: async () => (await adminPanelApi.contacts(status)).data?.contacts || [],
  });
  const contacts = data || [];
  const selected = contacts.find((c) => c._id === selectedId) || null;

  // On wide screens, open the first message automatically
  useEffect(() => {
    if (!selectedId && contacts.length && typeof window !== "undefined" && window.innerWidth >= 1024) {
      setSelectedId(contacts[0]._id);
    }
  }, [contacts, selectedId]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["adminContacts"] });
    qc.invalidateQueries({ queryKey: ["adminOverview"] });
  };

  const setContactStatus = useMutation({
    mutationFn: ({ id, s }) => adminPanelApi.setContactStatus(id, s),
    onSuccess: (_d, { s }) => {
      toast.success(s === "resolved" ? "Marked resolved" : "Updated");
      refresh();
    },
    onError: (e) => toast.error(e.message || "Couldn't update message"),
  });
  const remove = useMutation({
    mutationFn: (id) => adminPanelApi.deleteContact(id),
    onSuccess: () => {
      toast.success("Message deleted");
      setSelectedId(null);
      refresh();
    },
    onError: (e) => toast.error(e.message || "Couldn't delete message"),
  });

  return (
    <div>
      <div role="tablist" className="tabs tabs-box tabs-sm mb-5 w-fit">
        {FILTERS.map((f) => (
          <button
            key={f.id || "all"}
            role="tab"
            aria-selected={status === f.id}
            className={`tab ${status === f.id ? "tab-active" : ""}`}
            onClick={() => {
              setStatus(f.id);
              setSelectedId(null);
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-16" />)}</div>
      ) : contacts.length === 0 ? (
        <div className="text-center py-16">
          <Inbox className="w-10 h-10 mx-auto text-base-content/40 mb-3" />
          <p className="font-semibold">Inbox zero</p>
          <p className="text-sm text-base-content/60">No {status ? FILTERS.find((f) => f.id === status)?.label.toLowerCase() : ""} messages.</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] gap-4 items-start">
          {/* List */}
          <ul className={`surface divide-y divide-base-300 overflow-hidden ${selected ? "hidden lg:block" : ""}`}>
            {contacts.map((c) => (
              <li key={c._id}>
                <button
                  onClick={() => setSelectedId(c._id)}
                  className={`w-full text-left p-3.5 transition-colors ${
                    selectedId === c._id ? "bg-primary/10" : "hover:bg-base-200/60"
                  }`}
                >
                  <div className="flex items-baseline gap-2">
                    {c.status === "new" && <span className="w-2 h-2 rounded-full bg-info shrink-0 self-center" aria-label="New" />}
                    <span className={`truncate ${c.status === "new" ? "font-semibold" : "font-medium"}`}>{c.name}</span>
                    <span className="ml-auto text-[11px] text-base-content/50 shrink-0">{when(c.createdAt)}</span>
                  </div>
                  <p className="text-sm truncate mt-0.5">{c.subject || "(no subject)"}</p>
                  <p className="text-xs text-base-content/60 line-clamp-1 mt-0.5">{c.message}</p>
                </button>
              </li>
            ))}
          </ul>

          {/* Reading pane */}
          {selected ? (
            <article className="surface p-5 md:p-6">
              <button className="btn btn-sm btn-ghost -ml-2 mb-3 lg:hidden" onClick={() => setSelectedId(null)}>
                <ArrowLeft size={15} /> Back
              </button>
              <div className="flex flex-wrap items-start gap-3">
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-semibold leading-snug">{selected.subject || "(no subject)"}</h3>
                  <p className="text-sm text-base-content/70 mt-1">
                    {selected.name} · <a href={`mailto:${selected.email}`} className="link link-hover">{selected.email}</a>
                  </p>
                  <p className="text-xs text-base-content/50 mt-1 flex items-center gap-1">
                    <Clock size={12} /> {when(selected.createdAt)}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {selected.category && <span className="badge badge-sm badge-ghost">{selected.category}</span>}
                  <span className={`badge badge-sm ${STATUS_BADGE[selected.status] || "badge-ghost"}`}>{selected.status}</span>
                </div>
              </div>

              <div className="mt-5 text-sm leading-relaxed whitespace-pre-wrap break-words">{selected.message}</div>

              <div className="mt-6 pt-4 border-t border-base-300 flex flex-wrap gap-2">
                <a
                  href={`mailto:${selected.email}?subject=${encodeURIComponent(`Re: ${selected.subject || "Your message to My Trip Maps"}`)}`}
                  className="btn btn-sm btn-primary"
                  onClick={() => selected.status === "new" && setContactStatus.mutate({ id: selected._id, s: "in-progress" })}
                >
                  <Reply size={15} /> Reply by email
                </a>
                {selected.status !== "resolved" && (
                  <button
                    className="btn btn-sm btn-ghost border border-base-300"
                    onClick={() => setContactStatus.mutate({ id: selected._id, s: "resolved" })}
                    disabled={setContactStatus.isPending}
                  >
                    <Check size={15} /> Mark resolved
                  </button>
                )}
                <button
                  className="btn btn-sm btn-ghost text-error ml-auto"
                  onClick={() => window.confirm("Delete this message permanently?") && remove.mutate(selected._id)}
                  disabled={remove.isPending}
                >
                  <Trash2 size={15} /> Delete
                </button>
              </div>
            </article>
          ) : (
            <div className="hidden lg:flex surface p-10 items-center justify-center text-sm text-base-content/50">
              Select a message to read it
            </div>
          )}
        </div>
      )}
    </div>
  );
}
