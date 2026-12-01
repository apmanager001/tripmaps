import type { Metadata } from "next";
import EmbedMap from "./EmbedMap";

export const metadata: Metadata = {
  title: "Embedded trip map",
  robots: { index: false, follow: true },
};

export default async function EmbedMapPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ theme?: string; list?: string; replay?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  return (
    <EmbedMap
      id={id}
      theme={sp.theme === "light" || sp.theme === "dark" ? sp.theme : null}
      showList={sp.list !== "0"}
      autoReplay={sp.replay === "1"}
    />
  );
}
