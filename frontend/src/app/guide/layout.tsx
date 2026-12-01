import { generateMetadata, seoConfigs } from "@/lib/seo";

export const metadata = generateMetadata(seoConfigs.guide);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
