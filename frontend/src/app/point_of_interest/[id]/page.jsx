import PointOfInterest from "../comp/pointOfInterest";
import JsonLd from "@/components/JsonLd";
import { generateMetadata as buildMetadata, placeLd, breadcrumbLd } from "@/lib/seo";

async function getPlace(id) {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND}/pois/${id}`, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const data = await res.json();
    const poi = data?.data?.poi;
    return data?.success && poi && !poi.isPrivate ? { ...poi, __raw: data } : null;
  } catch (error) {
    console.error("Error fetching place for SEO:", error);
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const poi = await getPlace(id);
  if (!poi) {
    return buildMetadata({
      title: "Place",
      description: "A place pinned by a traveler on My Trip Maps.",
      url: `/point_of_interest/${id}`,
      noIndex: true,
    });
  }
  const mapName = typeof poi.map_id === "object" ? poi.map_id?.mapName : null;
  const by = poi.user_id?.username;
  return buildMetadata({
    title: mapName ? `${poi.locationName} – ${mapName}` : poi.locationName,
    description:
      poi.description ||
      `${poi.locationName}${by ? `, photographed and mapped by ${by}` : ""}. See photos, nearby places and directions on My Trip Maps.`,
    keywords: [poi.locationName, "places to visit", "travel photos", mapName].filter(Boolean),
    url: `/point_of_interest/${id}`,
    image: `/og/place/${id}`,
    type: "article",
    author: by,
    publishedTime: poi.created_at,
    modifiedTime: poi.updated_at,
  });
}

export default async function POIPage({ params }) {
  const { id } = await params;
  const poi = await getPlace(id);
  const map = poi && typeof poi.map_id === "object" ? poi.map_id : null;
  return (
    <>
      {poi && (
        <JsonLd
          data={[
            placeLd(poi),
            breadcrumbLd([
              { name: "Explore", url: "/maps" },
              ...(map?._id ? [{ name: map.mapName || "Map", url: `/maps/${map._id}` }] : []),
              { name: poi.locationName, url: `/point_of_interest/${id}` },
            ]),
          ]}
        />
      )}
      {/* Public places render on the server with their data, so the content is in the HTML */}
      <PointOfInterest poiId={id} initialData={poi?.__raw || null} />
    </>
  );
}
