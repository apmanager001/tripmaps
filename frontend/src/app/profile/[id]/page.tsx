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
  const user = await getProfile(decodeURIComponent(id));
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
      <Profile id={id} />
    </>
  );
}
