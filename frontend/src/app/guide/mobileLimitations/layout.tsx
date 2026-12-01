import { generateMetadata, seoConfigs, breadcrumbLd } from "@/lib/seo";
import JsonLd from "@/components/JsonLd";

const config = seoConfigs.guideMobileLimitations;
export const metadata = generateMetadata({ ...config, type: "article", section: "Guide" });

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: "Home", url: "/" },
          { name: "Guide", url: "/guide" },
          { name: config.title, url: config.url },
        ])}
      />
      {children}
    </>
  );
}
