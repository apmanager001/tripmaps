"use client";
import { useState } from "react";
import Link from "next/link";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { Trash2, Check, Eye, ImageOff, MapPin, Map as MapIcon, CheckCircle2, RefreshCw } from "lucide-react";
import { adminPanelApi } from "@/lib/api";
import { photoSrc } from "@/lib/photos";

const STATUSES = [
  { id: "pending", label: "Open" },
  { id: "reviewed", label: "Reviewed" },
  { id: "resolved", label: "Resolved" },
  { id: "dismissed", label: "Dismissed" },
  { id: "", label: "All" },
];
const STATUS_BADGE = {
  pending: "badge-warning",
  reviewed: "badge-info",
  resolved: "badge-success",
  dismissed: "badge-ghost",
};
const REASON_LABEL = {
  inappropriate: "Inappropriate",
  copyright: "Copyright",
  spam: "Spam",
  other: "Other",
};

const ago = (d) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

function RemoveDialog({ flag, onClose, onConfirm, busy }) {
  const [notes, setNotes] = useState("");
  return (
    <div className="modal modal-open" role="dialog" aria-modal="true">
      <div className="modal-box">
        <h3 className="font-semibold text-lg">Remove this photo?</h3>
        <p className="text-sm text-base-content/70 mt-2">
          The photo will be deleted from{" "}
          <b>{flag.poiId?.locationName || "the place"}</b>
          {flag.photoOwner?.username ? <> (owned by {flag.photoOwner.username})</> : null} and every report about it
          will be marked resolved. This can&apos;t be undone.
        </p>
        <label className="block mt-4 text-sm">
          <span className="block mb-1 text-base-content/70">Note for the record (optional)</span>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input w-full"
            placeholder="e.g. Contains personal information"
            maxLength={500}
          />
        </label>
        <div className="modal-action">
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn btn-error" onClick={() => onConfirm(notes)} disabled={busy}>
            {busy ? <span className="loading loading-spinner loading-sm" /> : <Trash2 size={16} />}
            Remove photo
          </button>
        </div>
      </div>
      <button className="modal-backdrop" onClick={onClose} aria-label="Close" />
    </div>
  );
}

export default function AdminReports() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const [removing, setRemoving] = useState(null);
  const [preview, setPreview] = useState(null);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["adminFlags", status, page],
    queryFn: () => adminPanelApi.flags({ status, page, limit: 12 }),
    placeholderData: keepPreviousData,
  });
  const flags = data?.data || [];
  const totalPages = data?.totalPages || 1;

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["adminFlags"] });
    qc.invalidateQueries({ queryKey: ["adminOverview"] });
  };

  const setFlag = useMutation({
    mutationFn: ({ id, s }) => adminPanelApi.setFlagStatus(id, s),
    onSuccess: (_d, { s }) => {
      toast.success(s === "dismissed" ? "Report dismissed – photo kept" : `Marked ${s}`);
      refresh();
    },
    onError: (e) => toast.error(e.message || "Couldn't update report"),
  });

  const remove = useMutation({
    mutationFn: ({ photoId, notes }) => adminPanelApi.removeReportedPhoto(photoId, notes),
    onSuccess: (res) => {
      toast.success(`Photo removed${res?.data?.reportsResolved > 1 ? ` · ${res.data.reportsResolved} reports resolved` : ""}`);
      setRemoving(null);
      refresh();
    },
    onError: (e) => {
      toast.error(e.message || "Couldn't remove photo");
      refresh();
    },
  });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div role="tablist" className="tabs tabs-box tabs-sm">
          {STATUSES.map((s) => (
            <button
              key={s.id || "all"}
              role="tab"
              aria-selected={status === s.id}
              className={`tab ${status === s.id ? "tab-active" : ""}`}
              onClick={() => {
                setStatus(s.id);
                setPage(1);
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
        <span className="text-sm text-base-content/60">{data ? `${data.total ?? flags.length} total` : ""}</span>
        <button onClick={() => refetch()} className="btn btn-sm btn-ghost btn-square ml-auto" aria-label="Refresh" title="Refresh">
          <RefreshCw size={15} className={isFetching ? "animate-spin" : ""} />
        </button>
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton h-80" />)}
        </div>
      ) : flags.length === 0 ? (
        <div className="text-center py-16">
          <CheckCircle2 className="w-10 h-10 mx-auto text-success mb-3" />
          <p className="font-semibold">{status === "pending" ? "No open reports" : "Nothing here"}</p>
          <p className="text-sm text-base-content/60">Reported photos will show up here for review.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {flags.map((f) => {
            const photo = f.photoId && typeof f.photoId === "object" ? f.photoId : null;
            const src = photoSrc(photo, "card");
            const open = f.status === "pending" || f.status === "reviewed";
            return (
              <article key={f._id} className="surface overflow-hidden flex flex-col">
                <button
                  type="button"
                  onClick={() => src && setPreview(photoSrc(photo, "full"))}
                  className="relative aspect-[4/3] bg-base-200 overflow-hidden"
                  aria-label="View photo full size"
                >
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={src} alt="Reported photo" className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <span className="absolute inset-0 flex flex-col items-center justify-center text-base-content/50 text-sm gap-1">
                      <ImageOff size={24} /> Photo deleted
                    </span>
                  )}
                  <span className="absolute top-2 left-2 flex gap-1">
                    <span className={`badge badge-sm ${STATUS_BADGE[f.status] || "badge-ghost"}`}>{f.status}</span>
                    <span className="badge badge-sm bg-black/60 text-white border-0">{REASON_LABEL[f.reason] || f.reason}</span>
                  </span>
                  {src && (
                    <span className="absolute bottom-2 right-2 btn btn-xs bg-base-100/90 border-0">
                      <Eye size={12} /> View
                    </span>
                  )}
                </button>

                <div className="p-4 flex flex-col gap-2 flex-1 text-sm">
                  {f.details ? (
                    <p className="text-base-content/80 line-clamp-3">&ldquo;{f.details}&rdquo;</p>
                  ) : (
                    <p className="text-base-content/50 italic">No details given</p>
                  )}
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-base-content/70">
                    <dt>Reported by</dt>
                    <dd className="truncate">{f.flaggedBy?.username || "unknown"} · {ago(f.createdAt)}</dd>
                    <dt>Owner</dt>
                    <dd className="truncate">
                      {f.photoOwner?.username ? (
                        <Link href={`/profile/${f.photoOwner.username}`} className="link link-hover">{f.photoOwner.username}</Link>
                      ) : "unknown"}
                    </dd>
                  </dl>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    {f.poiId?._id && (
                      <Link href={`/point_of_interest/${f.poiId._id}`} className="link link-primary link-hover inline-flex items-center gap-1">
                        <MapPin size={12} /> {f.poiId.locationName}
                      </Link>
                    )}
                    {f.mapId?._id && (
                      <Link href={`/maps/${f.mapId._id}`} className="link link-primary link-hover inline-flex items-center gap-1">
                        <MapIcon size={12} /> {f.mapId.mapName}
                      </Link>
                    )}
                  </div>
                  {f.adminNotes && (
                    <p className="text-xs bg-base-200 rounded-lg px-2.5 py-1.5">
                      <b>Note:</b> {f.adminNotes}
                      {f.reviewedBy?.username && <> · {f.reviewedBy.username}</>}
                    </p>
                  )}

                  {open && (
                    <div className="mt-auto pt-3 border-t border-base-300 flex gap-2">
                      <button
                        onClick={() => setRemoving(f)}
                        disabled={!photo}
                        className="btn btn-sm btn-error btn-soft flex-1"
                      >
                        <Trash2 size={14} /> Remove photo
                      </button>
                      <button
                        onClick={() => setFlag.mutate({ id: f._id, s: "dismissed" })}
                        disabled={setFlag.isPending}
                        className="btn btn-sm btn-ghost border border-base-300 flex-1"
                        title="The photo is fine – close the report and keep it"
                      >
                        <Check size={14} /> Keep photo
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-6 flex justify-center join">
          <button className="join-item btn btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span className="join-item btn btn-sm pointer-events-none">{page} / {totalPages}</span>
          <button className="join-item btn btn-sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}

      {removing && (
        <RemoveDialog
          flag={removing}
          busy={remove.isPending}
          onClose={() => setRemoving(null)}
          onConfirm={(notes) => remove.mutate({ photoId: removing.photoId._id, notes })}
        />
      )}

      {preview && (
        <div className="modal modal-open" role="dialog" aria-modal="true" aria-label="Photo preview" onClick={() => setPreview(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Reported photo, full size" className="max-w-[92vw] max-h-[88vh] rounded-xl shadow-2xl" />
        </div>
      )}
    </div>
  );
}
