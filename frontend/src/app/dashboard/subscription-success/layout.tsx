import { generateMetadata, seoConfigs } from "@/lib/seo";

export const metadata = generateMetadata(seoConfigs.subscription);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
