"use client";
import { track, withShareUtm } from "@/lib/analytics";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Code2, Copy, Check, Link2, X, Instagram } from "lucide-react";
import toast from "react-hot-toast";
import SharedButtons from "@/app/dashboard/comp/maps/shareButtons";
import InstagramShare from "@/components/utility/InstagramShare";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://mytripmaps.com";

const SIZES = {
  responsive: { label: "Responsive", width: "100%", height: 480 },
  medium: { label: "640 × 480", width: 640, height: 480 },
  large: { label: "960 × 600", width: 960, height: 600 },
};

export function buildEmbedCode({ mapId, mapName, size = "responsive", theme = "auto", showList = true }) {
  const s = SIZES[size] || SIZES.responsive;
  const params = new URLSearchParams();
  if (theme !== "auto") params.set("theme", theme);
  if (!showList) params.set("list", "0");
  const qs = params.toString();
  const src = `${SITE}/embed/map/${mapId}${qs ? `?${qs}` : ""}`;
  const title = (mapName || "Trip map").replace(/"/g, "&quot;");
  return `<iframe src="${src}" width="${s.width}" height="${s.height}" style="border:0;border-radius:12px;max-width:100%" loading="lazy" allowfullscreen title="${title} – My Trip Maps"></iframe>`;
}

function CopyField({ value, multiline = false, label, onCopied }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopied?.();
      toast.success(`${label} copied`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it manually.");
    }
  };
  return (
    <div className="relative">
      {multiline ? (
        <textarea
          readOnly
          value={value}
          rows={4}
          onFocus={(e) => e.target.select()}
          className="textarea w-full font-mono text-xs pr-12 resize-none"
          aria-label={label}
        />
      ) : (
        <input
          readOnly
          value={value}
          onFocus={(e) => e.target.select()}
          className="input w-full font-mono text-xs pr-12"
          aria-label={label}
        />
      )}
      <button
        onClick={copy}
        className="btn btn-sm btn-ghost btn-square absolute top-1.5 right-1.5"
        aria-label={`Copy ${label}`}
      >
        {copied ? <Check size={16} className="text-success" /> : <Copy size={16} />}
      </button>
    </div>
  );
}

/**
 * Share dialog for a map: link + social, embed code for blogs, Instagram image.
 */
export default function ShareMapDialog({ open, onClose, mapId, mapName, pois, isPrivate = false }) {
  const [tab, setTab] = useState("link");
  const [size, setSize] = useState("responsive");
  const [theme, setTheme] = useState("auto");
  const [showList, setShowList] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const url = `${SITE}/maps/${mapId}`;
  const embedCode = useMemo(
    () => buildEmbedCode({ mapId, mapName, size, theme, showList }),
    [mapId, mapName, size, theme, showList]
  );

  if (!open || !mounted) return null;

  const tabs = [
    { id: "link", label: "Link", icon: Link2 },
    { id: "embed", label: "Embed", icon: Code2 },
    ...(pois ? [{ id: "instagram", label: "Instagram", icon: Instagram }] : []),
  ];

  return createPortal(
    <div className="modal modal-open" role="dialog" aria-modal="true" aria-label="Share map">
      <div className="modal-box max-w-lg p-0 overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-5">
          <div>
            <h3 className="font-semibold text-lg">Share map</h3>
            <p className="text-sm text-base-content/60 truncate max-w-xs">{mapName}</p>
          </div>
          <button className="btn btn-sm btn-circle btn-ghost" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {isPrivate && (
          <div className="mx-5 mt-3 alert alert-warning alert-soft text-sm py-2">
            This map is private. Only you can open the link or embed until you make it public.
          </div>
        )}

        <div role="tablist" className="tabs tabs-border px-5 mt-3">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              className={`tab gap-1.5 ${tab === id ? "tab-active" : ""}`}
              onClick={() => setTab(id)}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-4">
          {tab === "link" && (
            <>
              <CopyField value={withShareUtm(url, "link")} label="Link" onCopied={() => track("map_shared", { method: "link" })} />
              <SharedButtons id={mapId} name={mapName} />
            </>
          )}

          {tab === "embed" && (
            <>
              <p className="text-sm text-base-content/70">
                Paste this code into your blog or website to show an interactive version of this map.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm">
                  <span className="block mb-1 text-base-content/70">Size</span>
                  <select className="select select-sm w-full" value={size} onChange={(e) => setSize(e.target.value)}>
                    {Object.entries(SIZES).map(([k, v]) => (
                      <option key={k} value={k}>{v.label}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  <span className="block mb-1 text-base-content/70">Theme</span>
                  <select className="select select-sm w-full" value={theme} onChange={(e) => setTheme(e.target.value)}>
                    <option value="auto">Match visitor</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm checkbox-primary"
                  checked={showList}
                  onChange={(e) => setShowList(e.target.checked)}
                />
                Show the list of places beside the map
              </label>
              <CopyField
                value={embedCode}
                multiline
                label="Embed code"
                onCopied={() => track("embed_copied", { size, theme, list: showList })}
              />
              <a
                href={`/embed/map/${mapId}${theme !== "auto" || !showList ? `?${new URLSearchParams({ ...(theme !== "auto" ? { theme } : {}), ...(!showList ? { list: "0" } : {}) })}` : ""}`}
                target="_blank"
                rel="noopener noreferrer"
                className="link link-primary text-sm"
              >
                Preview embed in a new tab
              </a>
            </>
          )}

          {tab === "instagram" && pois && <InstagramShare mapName={mapName} pois={pois} />}
        </div>
      </div>
      <button className="modal-backdrop" onClick={onClose} aria-label="Close" />
    </div>,
    document.body
  );
}
