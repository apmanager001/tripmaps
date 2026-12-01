import { generateMetadata, seoConfigs } from "@/lib/seo";

export const metadata = generateMetadata(seoConfigs.verifyEmail);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
