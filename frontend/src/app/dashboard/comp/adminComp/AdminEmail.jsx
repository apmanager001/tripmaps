"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { Send, Eye, Code, Download, Trash2, Users, Newspaper, Layers } from "lucide-react";
import { adminPanelApi } from "@/lib/api";

const AUDIENCES = [
  { id: "users", label: "Verified users", icon: Users, hint: "Account holders with a verified email" },
  { id: "subscribers", label: "Newsletter", icon: Newspaper, hint: "Everyone on the newsletter list" },
  { id: "both", label: "Everyone", icon: Layers, hint: "Both lists, without duplicates" },
];

function Composer() {
  const [audience, setAudience] = useState("users");
  const [subject, setSubject] = useState("");
  const [html, setHtml] = useState("");
  const [mode, setMode] = useState("write"); // write | preview
  const [confirming, setConfirming] = useState(false);

  const { data: counts } = useQuery({
    queryKey: ["adminAudiences"],
    queryFn: async () => (await adminPanelApi.audiences()).data,
    staleTime: 60 * 1000,
  });
  const recipients = counts?.[audience];

  const send = useMutation({
    mutationFn: () => adminPanelApi.broadcast({ subject: subject.trim(), htmlContent: html.trim(), audience }),
    onSuccess: (res) => {
      const d = res?.data || {};
      if (d.failed) toast(`Sent to ${d.successful} of ${d.totalRecipients}. ${d.failed} failed.`, { icon: "⚠️" });
      else toast.success(`Sent to ${d.successful} recipients`);
      setSubject("");
      setHtml("");
      setConfirming(false);
      setMode("write");
    },
    onError: (e) => {
      toast.error(e.message || "Couldn't send email");
      setConfirming(false);
    },
  });

  const ready = subject.trim() && html.trim() && recipients > 0;

  return (
    <section className="surface p-5 md:p-6">
      <h3 className="font-semibold text-lg">Send an announcement</h3>
      <p className="text-sm text-base-content/60 mb-5">Each email starts with a short greeting, followed by your message.</p>

      <fieldset className="mb-5">
        <legend className="text-sm font-medium mb-2">Send to</legend>
        <div className="grid sm:grid-cols-3 gap-2">
          {AUDIENCES.map(({ id, label, icon: Icon, hint }) => (
            <label
              key={id}
              className={`rounded-xl border p-3 cursor-pointer transition-colors flex gap-3 ${
                audience === id ? "border-primary bg-primary/5" : "border-base-300 hover:border-primary/40"
              }`}
            >
              <input type="radio" name="audience" className="radio radio-primary radio-sm mt-0.5" checked={audience === id} onChange={() => setAudience(id)} />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-medium">
                  <Icon size={14} /> {label}
                </span>
                <span className="block text-xs text-base-content/60">{hint}</span>
                <span className="block text-xs font-semibold mt-1 tabular-nums">
                  {counts ? `${counts[id]} recipient${counts[id] === 1 ? "" : "s"}` : "…"}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block mb-4">
        <span className="flex justify-between text-sm font-medium mb-1.5">
          Subject <span className="font-normal text-base-content/50 tabular-nums">{subject.length}/100</span>
        </span>
        <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={100} className="input w-full" placeholder="What's new on My Trip Maps" />
      </label>

      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium">Message (HTML)</span>
        <div role="tablist" className="tabs tabs-box tabs-xs">
          <button role="tab" aria-selected={mode === "write"} className={`tab gap-1 ${mode === "write" ? "tab-active" : ""}`} onClick={() => setMode("write")}>
            <Code size={12} /> Write
          </button>
          <button role="tab" aria-selected={mode === "preview"} className={`tab gap-1 ${mode === "preview" ? "tab-active" : ""}`} onClick={() => setMode("preview")}>
            <Eye size={12} /> Preview
          </button>
        </div>
      </div>
      {mode === "write" ? (
        <textarea
          value={html}
          onChange={(e) => setHtml(e.target.value)}
          rows={12}
          className="textarea w-full font-mono text-sm"
          placeholder={"<h2>New this month</h2>\n<p>You can now replay your trips…</p>"}
          aria-label="Message HTML"
        />
      ) : (
        <div className="rounded-xl border border-base-300 overflow-hidden bg-white">
          {/* Sandboxed: scripts in the HTML can't run, and it can't touch this page */}
          <iframe
            title="Email preview"
            sandbox=""
            className="w-full h-80"
            srcDoc={`<div style="font-family:Arial,sans-serif;max-width:600px;margin:16px auto;padding:0 16px;color:#1e293b"><p>Hello [name],</p>${html || '<p style="color:#94a3b8">Nothing to preview yet.</p>'}</div>`}
          />
        </div>
      )}

      <div className="mt-5 flex items-center justify-end gap-3">
        {!ready && <span className="text-xs text-base-content/50">Add a subject and message to send</span>}
        <button className="btn btn-primary" disabled={!ready || send.isPending} onClick={() => setConfirming(true)}>
          <Send size={16} /> Send{recipients ? ` to ${recipients}` : ""}
        </button>
      </div>

      {confirming && (
        <div className="modal modal-open" role="dialog" aria-modal="true">
          <div className="modal-box">
            <h3 className="font-semibold text-lg">Send this email to {recipients} people?</h3>
            <p className="text-sm text-base-content/70 mt-2">
              &ldquo;{subject}&rdquo; will go to {AUDIENCES.find((a) => a.id === audience)?.label.toLowerCase()}. Emails can&apos;t be unsent.
            </p>
            <div className="modal-action">
              <button className="btn btn-ghost" onClick={() => setConfirming(false)} disabled={send.isPending}>Cancel</button>
              <button className="btn btn-primary" onClick={() => send.mutate()} disabled={send.isPending}>
                {send.isPending ? <span className="loading loading-spinner loading-sm" /> : <Send size={16} />}
                {send.isPending ? "Sending…" : "Send now"}
              </button>
            </div>
          </div>
          <button className="modal-backdrop" onClick={() => !send.isPending && setConfirming(false)} aria-label="Close" />
        </div>
      )}
    </section>
  );
}

function Subscribers() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({
    queryKey: ["adminSubscribers"],
    queryFn: async () => {
      const res = await adminPanelApi.subscribers();
      return Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
    },
  });

  const remove = useMutation({
    mutationFn: (id) => adminPanelApi.deleteSubscriber(id),
    onSuccess: () => {
      toast.success("Subscriber removed");
      qc.invalidateQueries({ queryKey: ["adminSubscribers"] });
      qc.invalidateQueries({ queryKey: ["adminAudiences"] });
      qc.invalidateQueries({ queryKey: ["adminOverview"] });
    },
    onError: (e) => toast.error(e.message || "Couldn't remove subscriber"),
  });

  const exportCsv = () => {
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [["email", "subscribed_at"], ...data.map((s) => [s.email, s.createdAt ? new Date(s.createdAt).toISOString() : ""])];
    const csv = rows.map((r) => r.map(esc).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), {
      href: url,
      download: `newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv`,
    });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="surface p-5 md:p-6">
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div>
          <h3 className="font-semibold text-lg">Newsletter subscribers</h3>
          <p className="text-sm text-base-content/60">{isLoading ? "Loading…" : `${data.length} subscribed`}</p>
        </div>
        <button onClick={exportCsv} disabled={!data.length} className="btn btn-sm btn-ghost border border-base-300 ml-auto">
          <Download size={15} /> Export CSV
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-10" />)}</div>
      ) : data.length === 0 ? (
        <p className="text-sm text-base-content/60 py-6 text-center">No subscribers yet.</p>
      ) : (
        <ul className="divide-y divide-base-300 max-h-[28rem] overflow-y-auto -mx-2">
          {data.map((s) => (
            <li key={s._id || s.email} className="flex items-center gap-3 px-2 py-2.5 group">
              <span className="flex-1 min-w-0 text-sm truncate">{s.email}</span>
              <span className="text-xs text-base-content/50 shrink-0 hidden sm:block">
                {s.createdAt ? new Date(s.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : ""}
              </span>
              <button
                onClick={() => window.confirm(`Remove ${s.email} from the newsletter?`) && remove.mutate(s._id)}
                disabled={remove.isPending || !s._id}
                className="btn btn-xs btn-ghost btn-square text-base-content/50 hover:text-error md:opacity-0 group-hover:opacity-100 focus:opacity-100"
                aria-label={`Remove ${s.email}`}
              >
                <Trash2 size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function AdminEmail() {
  return (
    <div className="grid xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-5 items-start">
      <Composer />
      <Subscribers />
    </div>
  );
}
