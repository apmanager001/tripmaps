import { generateMetadata, seoConfigs } from "@/lib/seo";
import React, { Suspense } from "react";
import Dashboard from "./comp/dashboard";

export const metadata = generateMetadata(seoConfigs.dashboard);

const Page = () => {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          Loading dashboard...
        </div>
      }
    >
      <div className='relative'>
        <Dashboard />
      </div>
    </Suspense>
  );
};

export default Page;
