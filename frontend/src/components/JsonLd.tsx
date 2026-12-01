import { ldJson } from "@/lib/seo";

/** Server-rendered JSON-LD structured data. */
export default function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(data) }} />;
}
