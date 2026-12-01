import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function SectionHeader({ eyebrow, title, description, href, linkLabel = "See all", align = "left" }) {
  const centered = align === "center";
  return (
    <div
      className={`flex flex-col gap-4 mb-8 ${
        centered ? "items-center text-center" : "md:flex-row md:items-end md:justify-between"
      }`}
    >
      <div className={centered ? "max-w-2xl" : "max-w-2xl"}>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h2 className="text-2xl md:text-3xl font-bold tracking-tight">{title}</h2>
        {description && <p className="mt-2 text-base-content/70">{description}</p>}
      </div>
      {href && (
        <Link href={href} className="btn btn-ghost btn-sm text-primary group shrink-0">
          {linkLabel}
          <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

export function CardSkeleton({ count = 3, aspect = "aspect-[16/10]" }) {
  return Array.from({ length: count }).map((_, i) => (
    <div key={i} className="rounded-2xl border border-base-300 overflow-hidden bg-base-100">
      <div className={`skeleton rounded-none ${aspect}`} />
      <div className="p-4 space-y-2">
        <div className="skeleton h-5 w-2/3" />
        <div className="skeleton h-3 w-full" />
        <div className="skeleton h-3 w-1/2" />
      </div>
    </div>
  ));
}
