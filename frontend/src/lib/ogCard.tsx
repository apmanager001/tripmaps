import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };
const BACKEND = process.env.NEXT_PUBLIC_BACKEND || "http://localhost:5000";
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://mytripmaps.com";

type Photo = { isPrimary?: boolean; thumbnailUrl?: string; mediumUrl?: string; s3Url?: string };
type Poi = { photos?: Photo[]; date_visited?: string };

export async function fetchJson(path: string) {
  try {
    const res = await fetch(`${BACKEND}${path}`, { next: { revalidate: 1800 } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export const coverOf = (poi?: Poi) => {
  const ph = poi?.photos?.find((p) => p?.isPrimary) || poi?.photos?.[0];
  // ~800px card size is plenty for a 1200×630 collage; full size as fallback for older photos
  return ph?.mediumUrl || ph?.s3Url || ph?.thumbnailUrl || null;
};

export function dateRange(pois: Poi[]) {
  const ts = pois
    .flatMap((p) => [p.date_visited, ...(p.photos || []).map((ph: Photo & { date_visited?: string }) => ph.date_visited)])
    .filter(Boolean)
    .map((d) => new Date(d as string).getTime())
    .filter((t) => !Number.isNaN(t))
    .sort((a, b) => a - b);
  if (!ts.length) return null;
  const f = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  return f(ts[0]) === f(ts[ts.length - 1]) ? f(ts[0]) : `${f(ts[0])} – ${f(ts[ts.length - 1])}`;
}

/**
 * Shared 1200×630 social card: text on the left, photo collage on the right.
 */
export function renderCard({
  eyebrow,
  title,
  subtitle,
  meta,
  photos,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string | null;
  meta?: string[];
  photos: string[];
}) {
  const imgs = photos.slice(0, 3);
  const titleSize = title.length > 40 ? 52 : title.length > 24 ? 62 : 72;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#fbfaf7",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: imgs.length ? 620 : 1200,
            padding: "56px 56px 48px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: 3,
                textTransform: "uppercase",
                color: "#0f766e",
              }}
            >
              {eyebrow}
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 18,
                fontSize: titleSize,
                fontWeight: 800,
                lineHeight: 1.05,
                color: "#1e293b",
                letterSpacing: -1.5,
              }}
            >
              {title.length > 70 ? `${title.slice(0, 67)}…` : title}
            </div>
            {subtitle ? (
              <div style={{ display: "flex", marginTop: 20, fontSize: 28, color: "#475569" }}>{subtitle}</div>
            ) : null}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {meta && meta.length ? (
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                {meta.map((m) => (
                  <div
                    key={m}
                    style={{
                      display: "flex",
                      fontSize: 22,
                      color: "#0f172a",
                      background: "#e9e5dc",
                      borderRadius: 999,
                      padding: "8px 20px",
                    }}
                  >
                    {m}
                  </div>
                ))}
              </div>
            ) : null}
            <div style={{ display: "flex", alignItems: "center", marginTop: 28, fontSize: 24, color: "#64748b" }}>
              <div
                style={{
                  display: "flex",
                  width: 14,
                  height: 14,
                  borderRadius: 999,
                  background: "#e0703a",
                  marginRight: 12,
                }}
              />
              {SITE.replace(/^https?:\/\//, "")}
            </div>
          </div>
        </div>

        {imgs.length > 0 && (
          <div style={{ display: "flex", flex: 1, padding: 24, paddingLeft: 0, gap: 12 }}>
            {imgs.length === 1 ? (
              // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
              <img src={imgs[0]} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 28 }} />
            ) : (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
                <img src={imgs[0]} style={{ width: imgs.length === 3 ? 340 : 270, height: "100%", objectFit: "cover", borderRadius: 28 }} />
                <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 12 }}>
                  {imgs.slice(1).map((src, i) => (
                    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
                    <img key={i} src={src} style={{ width: "100%", flex: 1, objectFit: "cover", borderRadius: 28 }} />
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    ),
    { ...OG_SIZE, headers: { "Cache-Control": "public, max-age=1800, s-maxage=1800" } }
  );
}

export function fallbackCard(title = "My Trip Maps") {
  return renderCard({
    eyebrow: "My Trip Maps",
    title,
    subtitle: "Turn your travel photos into maps you can share.",
    photos: [],
  });
}
