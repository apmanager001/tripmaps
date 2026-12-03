import type { Metadata } from "next";
import IndividualMap from "../comp/individualMap";
import JsonLd from "@/components/JsonLd";
import { generateMapMetadata, generateMetadata as buildMetadata, mapLd, breadcrumbLd } from "@/lib/seo";

interface MapPageProps {
  params: Promise<{ id: string }>;
}

/** Map data for SEO. `?preview=1` keeps these server fetches out of the view count. */
async function getMap(id: string) {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND}/map/${id}?preview=1`, {
      next: { revalidate: 1800 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.success && data.data?.map ? { map: data.data.map, pois: data.data.pois || [], raw: data } : null;
  } catch (error) {
    console.error("Error fetching map for SEO:", error);
    return null;
  }
}

export async function generateMetadata({ params }: MapPageProps): Promise<Metadata> {
  const { id } = await params;
  const data = await getMap(id);
  if (data && !data.map.isPrivate) return generateMapMetadata({ ...data.map, pois: data.pois });
  return buildMetadata({
    title: "Travel map",
    description: "A travel map on My Trip Maps.",
    url: `/maps/${id}`,
    noIndex: true, // private, deleted or unavailable maps shouldn't be indexed
  });
}

export default async function MapPage({ params }: MapPageProps) {
  const { id } = await params;
  const data = await getMap(id);
  return (
    <>
      {data && !data.map.isPrivate && (
        <JsonLd
          data={[
            mapLd(data.map, data.pois),
            breadcrumbLd([
              { name: "Explore", url: "/maps" },
              ...(data.map.user_id?.username
                ? [{ name: data.map.user_id.username, url: `/profile/${encodeURIComponent(data.map.user_id.username)}` }]
                : []),
              { name: data.map.mapName, url: `/maps/${id}` },
            ]),
          ]}
        />
      )}
      {/* Public maps render on the server with their data, so the content is in the HTML */}
      <IndividualMap id={id} initialData={data && !data.map.isPrivate ? data.raw : null} />
    </>
  );
}
