"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Map as MapIcon, Eye } from "lucide-react";
import { userApi } from "@/lib/api";
import ProfilePictureUpload from "@/components/ProfilePictureUpload";
import SectionHeader from "./SectionHeader";

const fetchTopUsers = async () => {
  const response = await userApi.getTopUsers(10);
  return response.data || [];
};

export default function TopUsers({ initialData }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["topUsers"],
    // Seeded on the server (homepage ISR) so the links are in the HTML for search engines
    initialData: Array.isArray(initialData) ? initialData : undefined,
    queryFn: fetchTopUsers,
    staleTime: 5 * 60 * 1000,
    retry: 2,
    retryDelay: 1000,
  });

  return (
    <section className="py-16 px-6" id="top-users">
      <div className="max-w-7xl mx-auto">
        <SectionHeader
          eyebrow="Community"
          title="Top travelers"
          description="Follow the explorers mapping the most ground."
        />

        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="skeleton h-44 rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <p className="text-error">Couldn&apos;t load travelers right now.</p>
        ) : !data?.length ? (
          <p className="text-base-content/60">No travelers yet.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {data.slice(0, 10).map((user, i) => (
              <Link
                key={user._id}
                href={`/profile/${user.username}`}
                className="surface relative p-5 flex flex-col items-center text-center gap-3 hover:border-primary/50 hover:-translate-y-0.5 hover:shadow-md transition-all"
              >
                {i < 3 && (
                  <span className="absolute top-3 left-3 badge badge-sm badge-soft badge-accent font-semibold">
                    #{i + 1}
                  </span>
                )}
                <ProfilePictureUpload
                  currentUser={user}
                  size="md"
                  showUserInfo={false}
                  className="justify-center"
                />
                <p className="font-semibold truncate max-w-full">{user.username}</p>
                <div className="flex gap-3 text-xs text-base-content/60">
                  <span className="flex items-center gap-1">
                    <MapIcon size={12} /> {user.mapCount || user.mapsCount || 0}
                  </span>
                  <span className="flex items-center gap-1">
                    <Eye size={12} /> {user.totalViews || 0}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
