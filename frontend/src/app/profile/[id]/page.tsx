import type { Metadata } from "next";
import Profile from "../comp/profile";
import JsonLd from "@/components/JsonLd";
import { generateProfileMetadata, personLd, breadcrumbLd } from "@/lib/seo";

interface ProfilePageProps {
  params: Promise<{ id: string }>;
}

async function getProfile(username: string) {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND}/profile/${encodeURIComponent(username)}`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.success && data.data?.user ? data.data.user : null;
  } catch (error) {
    console.error("Error fetching profile for SEO:", error);
    return null;
  }
}

/** Same shape the profile component builds client-side (profile + up to 50 public maps). */
async function getProfilePageData(username: string) {
  const base = process.env.NEXT_PUBLIC_BACKEND;
  try {
    const [profileRes, mapsRes] = await Promise.all([
      fetch(`${base}/users/profile/${encodeURIComponent(username)}`, { next: { revalidate: 600 } }),
      fetch(`${base}/users/${encodeURIComponent(username)}/maps?page=1&limit=50`, { next: { revalidate: 600 } }),
    ]);
    if (!profileRes.ok) return null;
    const profile = await profileRes.json();
    const maps = mapsRes.ok ? await mapsRes.json() : null;
    if (!profile?.success) return null;
    return { ...profile, data: { ...profile.data, maps: maps?.data?.maps || profile.data?.maps || [] } };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: ProfilePageProps): Promise<Metadata> {
  const { id } = await params;
  const username = decodeURIComponent(id);
  const user = await getProfile(username);
  if (!user) {
    return { ...generateProfileMetadata(username), robots: { index: false, follow: true } };
  }
  return generateProfileMetadata(user.username, user);
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { id } = await params;
  const username = decodeURIComponent(id);
  const [user, initialData] = await Promise.all([getProfile(username), getProfilePageData(username)]);
  return (
    <>
      {user && (
        <JsonLd
          data={[
            personLd(user),
            breadcrumbLd([
              { name: "Explore", url: "/maps" },
              { name: user.username, url: `/profile/${encodeURIComponent(user.username)}` },
            ]),
          ]}
        />
      )}
      {/* Rendered on the server with the profile's data so the content is in the HTML */}
      <Profile id={id} initialData={initialData} />
    </>
  );
}
