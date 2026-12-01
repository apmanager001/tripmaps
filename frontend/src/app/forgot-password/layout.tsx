import { generateMetadata, seoConfigs } from "@/lib/seo";

export const metadata = generateMetadata(seoConfigs.forgotPassword);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
